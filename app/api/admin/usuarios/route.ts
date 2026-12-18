import { autenticado, ErrorPortal, opcionesAlta, respuesta } from "../../servicio";

export const GET = autenticado(async (req, pb) => {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  const pagina = Number(req.nextUrl.searchParams.get("pagina") ?? 1);
  if (q.length > 180 || !Number.isSafeInteger(pagina) || pagina < 1 || pagina > 100000)
    throw new ErrorPortal("Revisá la búsqueda o el número de página.");
  const datos = await pb.collection("users").getList(pagina, 10, {
    ...opcionesAlta(), sort: "name,id", fields: "id,name,email,roles,versionRoles",
    filter: q ? pb.filter("name ~ {:q} || email ~ {:q}", { q }) : "",
  });
  return respuesta({
    paginas: datos.totalPages,
    cuentas: datos.items.map(({ id, name, email, roles, versionRoles }) =>
      ({ id, nombre: name, email, roles, version: versionRoles })),
  });
}, "administrador");
