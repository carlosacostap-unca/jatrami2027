import { ClientResponseError } from "pocketbase";
import { roles } from "../../../../../roles";
import { autenticado, cuerpo, ErrorPortal, opcionesAlta, respuesta } from "../../../../servicio";
import { conflicto, prepararCambio, seleccionarRoles } from "../../cambios";

export const PUT = autenticado(async (req, pb, actor) => {
  const id = req.nextUrl.pathname.split("/").at(-2) ?? "";
  const datos = await (await cuerpo(req, 1024)).json().catch(() => null);
  if (!/^[a-z0-9]{15}$/.test(id) || !Array.isArray(datos?.roles) ||
      !Number.isSafeInteger(datos.version) || Object.keys(datos).length !== 2)
    throw new ErrorPortal("Revisá la cuenta y los roles seleccionados.");
  const nuevos = seleccionarRoles(datos.roles);
  const opciones = opcionesAlta();
  const usuarios = pb.collection("users");
  const { confirmar } = await prepararCambio(pb, actor);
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
  await confirmar(id, anteriores, nuevos, version);
  return respuesta({ roles: nuevos, version });
}, "administrador");
