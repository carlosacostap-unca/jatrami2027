import type PocketBase from "pocketbase";
import { ClientResponseError } from "pocketbase";
import { roles, type Rol } from "../../../roles";
import { ErrorPortal, opcionesAlta } from "../../servicio";

export const conflicto = () => new ErrorPortal("Los permisos cambiaron. Revisá la cuenta y confirmá de nuevo.", 409);

export function seleccionarRoles(lista: unknown) {
  if (!Array.isArray(lista)) throw new ErrorPortal("Revisá los roles seleccionados.");
  const nuevos = roles.filter(rol => lista.includes(rol));
  if (nuevos.length !== lista.length) throw new ErrorPortal("La selección de roles no es válida.");
  return nuevos;
}

async function ultimaSecuencia(pb: PocketBase) {
  const historial = await pb.collection("cambios_roles").getList(1, 1, {
    ...opcionesAlta(), sort: "-secuencia", fields: "secuencia", skipTotal: true,
  });
  return historial.items[0]?.secuencia ?? 0;
}

// Reservar la misma secuencia para altas y ediciones. Un cambio concurrente
// invalida el lote completo, incluso si se revocan administradores distintos.
export async function prepararCambio(pb: PocketBase, actor: string) {
  const secuencia = await ultimaSecuencia(pb) + 1;
  const { record } = await pb.collection("users").authRefresh();
  if (record.id !== actor || !record.roles.includes("administrador"))
    throw new ErrorPortal("Ya no tenés permisos de administración.", 403);

  const lote = pb.createBatch();
  async function confirmar(destinatario: string, anteriores: Rol[], nuevos: Rol[], version: number) {
    const opciones = opcionesAlta();
    lote.collection("cambios_roles").create({
      secuencia, actor, destinatario, origen: "portal", anteriores, nuevos, version,
    }, opciones);
    lote.collection("users").update(destinatario, { roles: nuevos, versionRoles: version }, opciones);
    try {
      await lote.send(opciones);
    } catch (e) {
      if (e instanceof ClientResponseError && [400, 403, 404].includes(e.status)) {
        const { record } = await pb.collection("users").authRefresh();
        if (!record.roles.includes("administrador"))
          throw new ErrorPortal("Ya no tenés permisos de administración.", 403);
        if (await ultimaSecuencia(pb) >= secuencia) throw conflicto();
      }
      throw e;
    }
  }
  return { lote, confirmar };
}
