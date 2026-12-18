import { ClientResponseError } from "pocketbase";
import { roles } from "../../../../../roles";
import { autenticado, cuerpo, ErrorPortal, opcionesAlta, respuesta } from "../../../../servicio";

const conflicto = () => new ErrorPortal("Los permisos cambiaron. Revisá la cuenta y confirmá de nuevo.", 409);

export const PUT = autenticado(async (req, pb, actor) => {
  const id = req.nextUrl.pathname.split("/").at(-2) ?? "";
  const datos = await (await cuerpo(req, 1024)).json().catch(() => null);
  if (!/^[a-z0-9]{15}$/.test(id) || !Array.isArray(datos?.roles) ||
      !Number.isSafeInteger(datos.version) || Object.keys(datos).length !== 2)
    throw new ErrorPortal("Revisá la cuenta y los roles seleccionados.");
  const nuevos = roles.filter(rol => datos.roles.includes(rol));
  if (nuevos.length !== datos.roles.length) throw new ErrorPortal("La selección de roles no es válida.");

  const opciones = opcionesAlta();
  const usuarios = pb.collection("users");
  // Leer primero la secuencia. Un cambio posterior hace fallar el índice único
  // del lote entero, incluso si se revocan administradores distintos a la vez.
  const historial = await pb.collection("cambios_roles").getList(1, 1, {
    ...opciones, sort: "-secuencia", fields: "secuencia", skipTotal: true,
  });
  const secuencia = (historial.items[0]?.secuencia ?? 0) + 1;
  const { record: vigente } = await usuarios.authRefresh();
  if (vigente.id !== actor || !vigente.roles.includes("administrador"))
    throw new ErrorPortal("Ya no tenés permisos de administración.", 403);
  const actual = await usuarios.getOne(id, opciones).catch(e => {
    if (e instanceof ClientResponseError && e.status === 404)
      throw new ErrorPortal("Cuenta no disponible.", 404);
    throw e;
  });
  if (actual.versionRoles !== datos.version) throw conflicto();
  const anteriores = roles.filter(rol => actual.roles.includes(rol));
  if (anteriores.join() === nuevos.join()) return respuesta({ roles: anteriores, version: datos.version });
  if (anteriores.includes("administrador") && !nuevos.includes("administrador")) {
    const otros = await usuarios.getList(1, 1, {
      ...opciones, fields: "id", skipTotal: true,
      filter: pb.filter('roles ~ "administrador" && id != {:id}', { id }),
    });
    if (!otros.items.length) throw new ErrorPortal("Debe quedar al menos un administrador.", 409);
  }
  const version = datos.version + 1;
  const lote = pb.createBatch();
  lote.collection("cambios_roles").create({
    secuencia, actor, destinatario: id, origen: "portal", anteriores, nuevos, version,
  }, opciones);
  lote.collection("users").update(id, { roles: nuevos, versionRoles: version }, opciones);
  try {
    await lote.send(opciones);
  } catch (e) {
    if (e instanceof ClientResponseError && [400, 403, 404].includes(e.status)) {
      const { record } = await usuarios.authRefresh();
      if (!record.roles.includes("administrador"))
        throw new ErrorPortal("Ya no tenés permisos de administración.", 403);
      const ultimo = await pb.collection("cambios_roles").getList(1, 1, {
        ...opciones, sort: "-secuencia", fields: "secuencia", skipTotal: true,
      });
      if (ultimo.items[0]?.secuencia >= secuencia) throw conflicto();
    }
    throw e;
  }
  return respuesta({ roles: nuevos, version });
}, "administrador");
