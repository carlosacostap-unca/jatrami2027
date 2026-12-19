import { isDeepStrictEqual } from "node:util";
import { diferencias, esquema, esquemaAntesDeNombre } from "./esquema-pocketbase.mjs";

// Para instancias administradas por API. Ejecutar después de verificar el respaldo.
export async function migrarNombre(pb, clave) {
  if (!pb.authStore.isSuperuser) throw Error("Se requiere acceso de gestión.");
  const colecciones = await pb.collections.getFullList();
  const buscar = nombre => colecciones.find(c => c.name === nombre);
  const usuarios = buscar("users");
  const args = [clave, usuarios.id, buscar("investigadores").id];
  const antes = esquemaAntesDeNombre(...args);
  const [nuevo] = esquema(...args);
  if (usuarios.updateRule === nuevo.updateRule) return false;
  if (antes.some(m => diferencias(buscar(m.name), m).length))
    throw Error("El esquema de partida no coincide con el esperado.");

  // Enviar exclusivamente la regla. El listado contiene opciones de OAuth enmascaradas.
  await pb.collections.update(usuarios.id, { updateRule: nuevo.updateRule });
  const actual = (await pb.collections.getFullList()).find(c => c.id === usuarios.id);
  if (!actual || !isDeepStrictEqual(actual, {
    ...usuarios, updated: actual.updated, updateRule: nuevo.updateRule,
  })) throw Error("Revisar la configuración de users después del cambio.");
  return true;
}
