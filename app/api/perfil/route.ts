import { autenticado, cuerpo, ErrorPortal, nombreCompleto, opcionesAlta, respuesta, rolesActuales } from "../servicio";

export const GET = autenticado(async (_, pb) => {
  if (!rolesActuales(pb).length) throw new ErrorPortal("Tu cuenta no tiene permisos asignados.", 403);
  return respuesta({ nombre: pb.authStore.record!.name });
});

export const PUT = autenticado(async (req, pb, id) => {
  if (!rolesActuales(pb).length) throw new ErrorPortal("Tu cuenta no tiene permisos asignados.", 403);
  const datos = await (await cuerpo(req, 4096)).json().catch(() => null);
  if (typeof datos?.nombre !== "string" || Object.keys(datos).length !== 1)
    throw new ErrorPortal("Ingresá únicamente tu nombre completo.");
  const name = nombreCompleto(datos.nombre);
  const cuenta = await pb.collection("users").update(id, { name }, opcionesAlta());
  return respuesta({ nombre: cuenta.name });
});
