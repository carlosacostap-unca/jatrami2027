import { isDeepStrictEqual } from "node:util";
import { diferencias, esquemaAntesDeNombre, esquemaAntesDeBajas } from "./esquema-pocketbase.mjs";

// Variante para instalaciones administradas por API. Usar después de un respaldo.
export async function migrarBajas(pb, clave) {
  if (!pb.authStore.isSuperuser) throw Error("Se requiere acceso de gestión.");
  const colecciones = await pb.collections.getFullList();
  const buscar = nombre => colecciones.find(c=>c.name===nombre);
  const usuarios = buscar("users"), perfiles = buscar("investigadores");
  const trabajos = buscar("resumenes"), historial = buscar("cambios_roles");
  const args = [clave,usuarios.id,perfiles.id];
  const antes = esquemaAntesDeBajas(...args);
  const [cuenta,,,auditoria,vista] = esquemaAntesDeNombre(...args);
  if (buscar(vista.name) || antes.some(m=>diferencias(buscar(m.name),m).length) ||
      perfiles.fields.find(f=>f.name==="usuario").cascadeDelete ||
      trabajos.fields.find(f=>f.name==="investigador").cascadeDelete ||
      historial.fields.some(f=>f.name==="vinculoPrevio"))
    throw Error("Revisar el esquema de partida antes de migrar las bajas.");
  const cambiar = (c,datos)=>pb.collections.update(c.id,datos);
  const cascada = (c,nombre,valor)=>cambiar(c,{
    fields:c.fields.map(f=>f.name===nombre?{...f,cascadeDelete:valor}:f),
  });
  const registros = pb.collection(historial.name);
  const leer = ()=>registros.getFullList({sort:"secuencia",
    fields:"id,secuencia,actor,destinatario,origen,anteriores,nuevos,version,created"});
  const eventos = await leer();
  const comprobar = async ()=>{
    if (!isDeepStrictEqual(eventos,await leer())) throw Error("Cambió el historial durante la migración.");
  };
  // Mantener la relación original hasta verificar todos los identificadores copiados.
  // Mientras createRule sea null los lotes del portal que cambian roles se revierten.
  const base = await cambiar(historial,{createRule:null});
  let etapa = base;
  let nuevaVista;
  try {
    await comprobar();
    etapa = await cambiar(base,{
      indexes:base.indexes.filter(sql=>!sql.includes("idx_version_roles")),
      fields:base.fields.map(f=>f.name==="destinatario"?{...f,name:"vinculoPrevio"}:f),
    });
    etapa = await cambiar(etapa,{
      fields:[...etapa.fields,auditoria.fields.find(f=>f.name==="destinatario")],
    });
    for (const {id,destinatario} of eventos) await registros.update(id,{destinatario});
    await comprobar();
    nuevaVista = await pb.collections.create(vista);
    await cascada(trabajos,"investigador",true);
    await cascada(perfiles,"usuario",true);
    // No reenviar opciones OAuth ni otros campos reservados de users.
    await cambiar(usuarios,{deleteRule:cuenta.deleteRule});
    const origen = auditoria.fields.find(f=>f.name==="origen");
    await cambiar(etapa,{
      fields:etapa.fields.filter(f=>f.name!=="vinculoPrevio")
        .map(f=>f.name==="origen"?{...f,values:origen.values}:f),
      indexes:historial.indexes,createRule:auditoria.createRule,
    });
  } catch (error) {
    // No reemplazar una columna de auditoría ya consolidada si se perdió la respuesta.
    const actual=await pb.collections.getOne(historial.id);
    if (actual.createRule!==null) throw error;
    if (nuevaVista) {
      await cambiar(usuarios,{deleteRule:null});
      await cascada(perfiles,"usuario",false);
      await cascada(trabajos,"investigador",false);
      await pb.collections.delete(nuevaVista.id);
    }
    if (actual.fields.some(f=>f.name==="vinculoPrevio")) {
      await cambiar(actual,{fields:actual.fields.filter(f=>f.name!=="destinatario")});
      await cambiar(actual,{fields:base.fields,indexes:base.indexes});
    }
    await cambiar(base,{createRule:historial.createRule});
    throw error;
  }
  await comprobar();
  return eventos.length;
}
