import { ClientResponseError, type default as PocketBase } from "pocketbase";
import type { NextRequest } from "next/server";
import { roles } from "../../../../roles";
import { autenticado, cuerpo, ErrorPortal, normalizarCorreo, opcionesAlta, respuesta } from "../../../servicio";
import { conflicto, prepararCambio } from "../cambios";

function destinatario(req: NextRequest, actor: string) {
  const id = req.nextUrl.pathname.split("/").at(-1) ?? "";
  if (!/^[a-z0-9]{15}$/.test(id)) throw new ErrorPortal("Cuenta inválida.");
  if (id === actor) throw new ErrorPortal("No podés eliminar tu propia cuenta.", 409);
  return id;
}

async function impacto(pb: PocketBase, id: string) {
  const opciones = opcionesAlta();
  const actual = await pb.collection("users").getOne(id, {
    ...opciones, fields: "email,roles,versionRoles",
  }).catch(e => {
    if (e instanceof ClientResponseError && e.status === 404)
      throw new ErrorPortal("La cuenta ya no está disponible.", 404);
    throw e;
  });
  const { cantidad, control } = await pb.collection("impacto_bajas").getOne(id, opciones);
  if (!Number.isSafeInteger(cantidad) || cantidad < 0 ||
      control !== [id, actual.versionRoles, cantidad].join("_")) throw conflicto();
  return { actual, cantidad, control };
}

export const GET = autenticado(async (req, pb, actor) => {
  const { actual, cantidad } = await impacto(pb, destinatario(req, actor));
  return respuesta({ cantidad, version: actual.versionRoles });
}, "administrador");

export const DELETE = autenticado(async (req, pb, actor) => {
  const id = destinatario(req, actor);
  const datos = await (await cuerpo(req, 2048)).json().catch(() => null);
  if (typeof datos?.email !== "string" || !Number.isSafeInteger(datos.version) ||
      !Number.isSafeInteger(datos.cantidad) || datos.cantidad < 0 ||
      datos.eliminarResumenes !== (datos.cantidad > 0) || Object.keys(datos).length !== 4)
    throw new ErrorPortal("Confirmá la cuenta y la eliminación de los resúmenes asociados.");

  // Compartir la secuencia con las ediciones de roles impide dos bajas cruzadas.
  const { confirmar } = await prepararCambio(pb, actor);
  const { actual, cantidad, control } = await impacto(pb, id);
  if (actual.versionRoles !== datos.version) throw conflicto();
  if (normalizarCorreo(datos.email) !== actual.email.toLowerCase())
    throw new ErrorPortal("El correo no coincide con el de la cuenta.");
  if (datos.cantidad !== cantidad)
    throw new ErrorPortal("Cambió la cantidad de resúmenes. Volvé a revisar la eliminación.", 409);

  // PocketBase vuelve a comparar el control dentro de la transacción.
  await confirmar(id, roles.filter(r => actual.roles.includes(r)), [], datos.version + 1, control);
  return respuesta({ eliminada: true, cantidad });
}, "administrador");
