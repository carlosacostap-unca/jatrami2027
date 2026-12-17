import PocketBase, { ClientResponseError } from "pocketbase";
import { NextRequest, NextResponse } from "next/server";

const cookie = "jatrami_sesion";
export const privado = { "Cache-Control": "private, no-store" };
export const respuesta = (datos: unknown, status = 200) =>
  NextResponse.json(datos, { status, headers: privado });

export class ErrorPortal extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

export function sesion(response: NextResponse, token = "") {
  response.cookies.set(cookie, token, {
    httpOnly: true, sameSite: "lax", path: "/",
    secure: process.env.APP_ORIGIN?.startsWith("https://") ?? true,
    maxAge: token ? 28800 : 0,
  });
  return response;
}

export function opcionesAlta() {
  const clave = process.env.PB_PORTAL_KEY;
  if (!clave || !/^[a-f0-9]{64}$/.test(clave)) throw new Error("Falta configurar las altas del portal");
  return { headers: { "X-Jatrami-Portal": clave }, redirect: "error" as const };
}

export function cliente() {
  const url = process.env.POCKETBASE_URL;
  if (!url) throw new Error("Servicio sin configurar");
  const pb = new PocketBase(url);
  pb.beforeSend = (url, options) => ({
    url, options: { ...options, cache: "no-store", signal: AbortSignal.timeout(20000) },
  });
  return pb;
}

export function endpoint(
  operacion: (req: NextRequest) => Promise<Response>,
) {
  return async (req: NextRequest) => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") {
        const origen = process.env.APP_ORIGIN;
        if (!origen || !process.env.POCKETBASE_URL) throw new Error("Configuración incompleta");
        if (req.headers.get("origin") !== origen)
          throw new ErrorPortal("El origen de la solicitud no es válido.", 403);
      }
      return await operacion(req);
    } catch (error) {
      if (error instanceof ErrorPortal)
        return respuesta({ error: error.message }, error.status);
      if (error instanceof ClientResponseError && error.status === 429)
        return respuesta({ error: "Demasiados intentos. Esperá un momento y volvé a intentar." }, 429);
      return respuesta({ error: "El servicio no está disponible en este momento. Volvé a intentarlo." }, 503);
    }
  };
}

export function autenticado(
  operacion: (req: NextRequest, pb: PocketBase, id: string) => Promise<Response>,
) {
  return endpoint(async req => {
    const ingresar = () => sesion(respuesta({ error: "Ingresá para continuar." }, 401));
    const token = req.cookies.get(cookie)?.value;
    if (!token) return ingresar();
    const pb = cliente();
    pb.authStore.save(token);
    if (!pb.authStore.isValid) return ingresar();
    try {
      await pb.collection("investigadores").authRefresh();
    } catch (e) {
      if (e instanceof ClientResponseError && [400,401,403,404].includes(e.status)) return ingresar();
      throw e;
    }
    return operacion(req, pb, pb.authStore.record!.id);
  });
}

// También limita envíos sin Content-Length antes de que se interprete el formulario.
export async function cuerpo(req: NextRequest, max: number) {
  const exceso = new ErrorPortal("La solicitud excede el tamaño permitido.", 413);
  if (Number(req.headers.get("content-length")) > max) throw exceso;
  const reader = req.body?.getReader();
  if (!reader) throw new ErrorPortal("Faltan los datos de la solicitud.");
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      await reader.cancel();
      throw exceso;
    }
    chunks.push(value);
  }
  return new Response(new Blob(chunks), {
    headers: { "Content-Type": req.headers.get("content-type") || "" },
  });
}

export async function cuenta(req: NextRequest, registro: boolean) {
  const datos = await (await cuerpo(req, 8192)).json().catch(() => null);
  const campos = registro ? ["nombre","email","password","passwordConfirm"] : ["email","password"];
  if (!datos || campos.some(k => typeof datos[k] !== "string") ||
      Object.keys(datos).some(k => !campos.includes(k))) throw new ErrorPortal("Revisá los campos de la cuenta.");
  const email = datos.email.trim().toLowerCase();
  const { password, passwordConfirm } = datos;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ErrorPortal("Ingresá un correo válido.");
  const pb = cliente();
  const cuentas = pb.collection("investigadores");
  if (registro) {
    const nombre = datos.nombre.trim();
    if (!nombre || nombre.length > 180) throw new ErrorPortal("Revisá tu nombre completo.");
    if (password.length < 8) throw new ErrorPortal("Usá una contraseña de al menos 8 caracteres.");
    if (password !== passwordConfirm) throw new ErrorPortal("Las contraseñas no coinciden.");
    try {
      await cuentas.create({ nombre, email, password, passwordConfirm }, opcionesAlta());
    } catch (e) {
      if (e instanceof ClientResponseError && e.status === 400) {
        if (e.response.data?.email?.code === "validation_not_unique")
          throw new ErrorPortal("Este correo ya tiene una cuenta. Podés ingresar.", 409);
        throw new ErrorPortal("No se pudo registrar la cuenta. Revisá el correo y la contraseña.");
      }
      throw e;
    }
    return respuesta({ creado: true }, 201);
  }
  try {
    const { token } = await cuentas.authWithPassword(email, password);
    return sesion(respuesta({ ingreso: true }), token);
  } catch (e) {
    if (e instanceof ClientResponseError && [400,401].includes(e.status))
      throw new ErrorPortal("Correo o contraseña incorrectos.", 401);
    throw e;
  }
}
