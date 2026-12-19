import { randomBytes } from "node:crypto";
import { ClientResponseError } from "pocketbase";
import { altaPublica, autenticado, cuerpo, ErrorPortal, normalizarCorreo, opcionesAlta, respuesta } from "../../servicio";
import { prepararCambio, seleccionarRoles } from "./cambios";
import { solicitarInvitacion } from "./invitacion";

export const GET = autenticado(async (req, pb) => {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  const pagina = Number(req.nextUrl.searchParams.get("pagina") ?? 1);
  if (q.length > 180 || !Number.isSafeInteger(pagina) || pagina < 1 || pagina > 100000)
    throw new ErrorPortal("Revisá la búsqueda o el número de página.");
  const datos = await pb.collection("users").getList(pagina, 10, {
    ...opcionesAlta(), sort: "name,id", fields: "id,name,email,roles,versionRoles,verified",
    filter: q ? pb.filter("name ~ {:q} || email ~ {:q}", { q }) : "",
  });
  return respuesta({
    paginas: datos.totalPages,
    cuentas: datos.items.map(({ id, name, email, roles, versionRoles, verified }) =>
      ({ id, nombre: name, email, roles, version: versionRoles, verificada: verified })),
  });
}, "administrador");

export const POST = autenticado(async (req, pb, actor) => {
  const datos = await (await cuerpo(req, 4096)).json().catch(() => null);
  if (typeof datos?.nombre !== "string" || typeof datos.email !== "string" ||
      typeof datos.invitar !== "boolean" || Object.keys(datos).length !== 4)
    throw new ErrorPortal("Revisá los datos del nuevo usuario.");
  const nombre = datos.nombre.trim();
  const email = normalizarCorreo(datos.email);
  if (!nombre || nombre.length > 180 || email.length > 180) throw new ErrorPortal("Revisá el nombre y el correo.");
  const nuevos = seleccionarRoles(datos.roles);
  if (!nuevos.length) throw new ErrorPortal("Seleccioná al menos un rol para la nueva cuenta.");

  const { lote, confirmar } = await prepararCambio(pb, actor);
  // PocketBase exige una clave al crear una cuenta. Nunca se envía al navegador.
  const password = randomBytes(32).toString("base64url");
  const id = randomBytes(8).toString("hex").slice(0, 15);
  lote.collection("users").create({
    ...altaPublica(), id, name: nombre, email, password, passwordConfirm: password,
  }, opcionesAlta());
  try {
    await confirmar(id, [], nuevos, 1);
  } catch (e) {
    if (e instanceof ClientResponseError && e.status === 400) {
      const existente = await pb.collection("users").getList(1, 1, {
        ...opcionesAlta(), filter: pb.filter("email = {:email}", { email }), fields: "id", skipTotal: true,
      });
      if (existente.items.length)
        throw new ErrorPortal("Ya existe una cuenta con ese correo. Buscala en el panel para editar sus roles.", 409);
    }
    throw e;
  }
  const invitacion = datos.invitar ? await solicitarInvitacion(email) : null;
  return respuesta({ id, roles: nuevos, version: 1, invitacion }, 201);
}, "administrador");
