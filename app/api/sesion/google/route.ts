import { ClientResponseError } from "pocketbase";
import { type NextRequest, type NextResponse } from "next/server";
import { altaPublica, cliente, cuerpo, endpoint, ErrorPortal, opcionesAlta, respuesta, sesion } from "../../servicio";

function origenPublico() {
  const url = new URL(process.env.POCKETBASE_PUBLIC_URL || process.env.POCKETBASE_URL || "");
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname))
    throw new Error("Falta el origen público de PocketBase");
  return url.origin;
}

const retorno = () => origenPublico() + "/api/oauth2-redirect";
const seguro = () => process.env.APP_ORIGIN?.startsWith("https://") ?? true;
const cookie = () => seguro() ? "__Host-jatrami_google" : "jatrami_google";

function intento(r: NextResponse, valor = "") {
  r.cookies.set(cookie(), valor, {
    httpOnly: true, sameSite: "strict", secure: seguro(), path: "/", maxAge: valor ? 300 : 0,
  });
  return r;
}

async function parametros(req: NextRequest) {
  const datos = await (await cuerpo(req, 8192)).json().catch(() => null);
  const campos = req.method === "PUT" ? ["state", "code"] : ["state"];
  if (typeof datos?.state !== "string" || !/^[a-zA-Z0-9_-]{20,128}$/.test(datos.state) ||
      Object.keys(datos).some(k => !campos.includes(k)))
    throw new ErrorPortal("La solicitud de Google no es válida.");
  return datos;
}

// Solo se usa para la suscripción anónima de una única respuesta OAuth de PocketBase.
export const GET = endpoint(async () => respuesta({ origen: origenPublico() }));

export const POST = endpoint(async req => {
  const { state } = await parametros(req);
  const { oauth2 } = await cliente().collection("users").listAuthMethods();
  const google = oauth2.providers.find(p => p.name === "google");
  if (!oauth2.enabled || !google || google.codeChallengeMethod !== "S256" || !google.codeVerifier)
    throw new ErrorPortal("El acceso con Google no está disponible en este momento.", 503);

  const url = new URL(google.authURL);
  if (url.origin !== "https://accounts.google.com" || !url.searchParams.get("code_challenge"))
    throw new Error("Configuración de Google inválida");
  url.searchParams.set("state", state);
  url.searchParams.set("redirect_uri", retorno());
  return intento(respuesta({ url: url.href }), state + ":" + google.codeVerifier);
});

export const PUT = endpoint(async req => {
  const { state, code } = await parametros(req);
  const [esperado, verificador] = req.cookies.get(cookie())?.value.split(":") ?? [];
  if (esperado !== state || !verificador || typeof code !== "string" || !code || code.length > 4096)
    throw new ErrorPortal("El acceso con Google venció. Volvé a intentarlo.", 400);

  try {
    // Solo se acepta el código. PocketBase obtiene el nombre y el correo de Google.
    const { token, record, meta } = await cliente().collection("users").authWithOAuth2Code(
      "google", code, verificador, retorno(), altaPublica(), opcionesAlta(),
    );
    if (!record.verified || !record.email || meta?.rawUser?.email_verified !== true)
      return intento(respuesta({ error: "Google debe verificar tu correo para continuar." }, 400));
    return intento(sesion(respuesta({ ingreso: true }), token));
  } catch (error) {
    if (error instanceof ClientResponseError && error.status === 400)
      return intento(respuesta({ error: "No pudimos verificar tu cuenta de Google. Volvé a intentarlo." }, 400));
    throw error;
  }
});
