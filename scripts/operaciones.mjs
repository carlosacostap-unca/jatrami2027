import PocketBase from "pocketbase";
import { parseEnv } from "node:util";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { diferencias, esquema, esquemaAnterior } from "./esquema-pocketbase.mjs";

export async function inventario(pb, version, clave) {
  const colecciones = await pb.collections.getFullList();
  const buscar = nombre => colecciones.find(c=>c.name===nombre);
  const usuarios = buscar("users"), perfil = buscar("investigadores");
  if (!usuarios || !perfil) throw Error("Esquema desconocido");
  const anterior = perfil.type==="auth";
  const modelos = anterior ? esquemaAnterior(clave,perfil.id) : esquema(clave,usuarios.id,perfil.id);
  const problemas = modelos.flatMap(c=>diferencias(buscar(c.name),c).map(k=>c.name+"."+k));
  const totales = {};
  for (const nombre of ["users","investigadores","resumenes","_externalAuths"]) {
    totales[nombre]=(await pb.collection(nombre).getList(1,1,{fields:"id"})).totalItems;
  }
  const {batch} = await pb.settings.getAll();
  const google = c => !!c.oauth2?.enabled && c.oauth2.providers.some(p=>p.name==="google");
  const referencias = colecciones.filter(c=>c.name!=="resumenes" &&
    c.fields.some(f=>f.type==="relation" && f.collectionId===perfil.id)).length;
  if (usuarios.type!=="auth" || !usuarios.fields.some(f=>f.name==="name"&&f.type==="text")) problemas.push("users.name");
  if (anterior && usuarios.fields.some(f=>["roles","versionRoles"].includes(f.name))) problemas.push("users.roles");
  if (!["0.36.5","0.40.6","0.43.3"].includes(version)) problemas.push("version");
  if (referencias) problemas.push("referencias");
  if (anterior && Object.values(totales).some(n=>n!==0)) problemas.push("conciliacion");
  const lotes = batch.enabled && batch.maxRequests>=3 && batch.timeout>0;
  if (!anterior && !lotes) problemas.push("lotes");
  if (!anterior && !google(usuarios)) problemas.push("google");
  return {anterior,totales,referencias,googleUsers:google(usuarios),googleAnterior:anterior&&google(perfil),lotes,problemas};
}

export async function inicializar(pb,id) {
  if (!pb.authStore.isSuperuser || !/^[a-z0-9]{15}$/.test(id)) throw Error("Designación inválida");
  const usuarios=pb.collection("users");
  const historial=await pb.collection("cambios_roles").getList(1,1);
  const admins=await usuarios.getList(1,1,{filter:'roles ~ "administrador"'});
  if (historial.items.length || admins.items.length) throw Error("Ya se inicializó la administración");
  const cuenta=await usuarios.getOne(id);
  if (!cuenta.verified || cuenta.versionRoles!==0) throw Error("Se requiere una cuenta verificada");
  const nuevos=[...cuenta.roles,"administrador"];
  const lote=pb.createBatch();
  lote.collection("cambios_roles").create({secuencia:1,actor:pb.authStore.record.id,
    destinatario:id,origen:"inicial",anteriores:cuenta.roles,nuevos,version:1});
  lote.collection("users").update(id,{roles:nuevos,versionRoles:1});
  await lote.send();
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const env=parseEnv(readFileSync(new URL("../.env.local",import.meta.url),"utf8"));
    const origen="https://pb-jatrami2027.epixum.com";
    if (env.POCKETBASE_URL?.replace(/\/$/,"")!==origen) throw Error();
    const pb = new PocketBase(origen);
    pb.beforeSend=(url,options)=>({url,options:{...options,redirect:"error",signal:AbortSignal.timeout(12000)}});
    await pb.collection("_superusers").authWithPassword(env.PB_SUPERUSER_EMAIL,env.PB_SUPERUSER_PASSWORD);
    const informe=await inventario(pb,process.env.PB_VERSION,env.PB_PORTAL_KEY);
    console.log(JSON.stringify(informe));
    if(informe.problemas.length || informe.anterior && process.argv[2]) process.exitCode=1;
    else if (process.argv[2]==="--primer-administrador") {
      await inicializar(pb,process.argv[3]);
      console.log("Administrador inicial registrado.");
    }
  } catch {
    console.error("No se pudo comprobar la instancia. Revisá la conexión y las credenciales locales.");
    process.exitCode=1;
  }
}
