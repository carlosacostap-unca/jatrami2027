import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { cp,copyFile,mkdir } from "node:fs/promises";
import PocketBase from "pocketbase";
import { instancia } from "./instancia.mjs";
import { esquemaAnterior } from "../scripts/esquema-pocketbase.mjs";
import { inicializar, inventario } from "../scripts/operaciones.mjs";
import { migrarBajas } from "../scripts/bajas-pocketbase.mjs";
import { migrarNombre } from "../scripts/nombre-pocketbase.mjs";

test("Actualización de bajas por API con historial, proveedor y reversión por fallo",async t=>{
  const pb=await instancia(t,true);
  await pb.detener();
  for(const nombre of ["1797379200_recepcion.js","1797552000_roles.js","1797638400_areas.js","1797724800_altas_admin.js"])
    await copyFile(join("pb_migrations",nombre),join(pb.migraciones,nombre));
  await pb.iniciar();
  const cliente=new PocketBase(pb.url);
  await cliente.collection("_superusers").authWithPassword("admin@example.org",pb.password);
  const secreto=crypto.randomUUID();
  await cliente.collections.update("users",{oauth2:{enabled:true,providers:[
    {name:"google",clientId:"demo",clientSecret:secreto},
  ]}});
  const password=crypto.randomUUID();
  const a=await cliente.collection("users").create({name:"Admin",verified:true,email:"ana@example.org",
    roles:["investigador"],password,passwordConfirm:password});
  await inicializar(cliente,a.id);
  await cliente.collection("investigadores").create({usuario:a.id});
  const original=await cliente.collection("cambios_roles").getFullList();
  const cuenta=await cliente.collection("users").getOne(a.id);
  const servicio=cliente.collections;
  const crear=servicio.create.bind(servicio);
  servicio.create=async()=>{throw Error("Interrupción simulada")};
  await assert.rejects(migrarBajas(cliente,pb.clave),/Interrupción simulada/);
  servicio.create=crear;
  assert.deepEqual(await cliente.collection("cambios_roles").getFullList(),original);
  assert.equal(await migrarBajas(cliente,pb.clave),1);
  assert.equal(await migrarNombre(cliente,pb.clave),true);
  assert.equal(await migrarNombre(cliente,pb.clave),false);
  assert.deepEqual(await cliente.collection("cambios_roles").getFullList(),original);
  assert.deepEqual(await cliente.collection("users").getOne(a.id),cuenta);
  assert.deepEqual((await inventario(cliente,"0.43.3",pb.clave)).problemas,[]);
  assert.equal((await cliente.collection("impacto_bajas").getOne(a.id)).cantidad,0);
  await pb.detener();
  const {DatabaseSync}=await import("node:sqlite");
  const db=new DatabaseSync(join(pb.dir,"datos","data.db"),{readOnly:true});
  try {
    const {options}=db.prepare("SELECT options FROM _collections WHERE name='users'").get();
    assert.equal(JSON.parse(options).oauth2.providers[0].clientSecret,secreto);
  } finally {db.close();}
});

for (const conDatos of [false,true]) test("Migración desde API " + (conDatos?"con conciliación":"vacía"),async t=>{
  const pb=await instancia(t,true);
  const admin=new PocketBase(pb.url);
  await admin.collection("_superusers").authWithPassword("admin@example.org",pb.password);
  const c=await admin.collections.create(esquemaAnterior(pb.clave)[0]);
  await admin.collections.create(esquemaAnterior(pb.clave,c.id)[1]);
  const antes=await inventario(admin,"0.40.6",pb.clave);
  assert.deepEqual(antes.problemas,[]);
  assert.deepEqual((await inventario(admin,"0.36.5",pb.clave)).problemas,[]);
  const password=crypto.randomUUID(), email="prueba@example.org";
  const cuenta=new PocketBase(pb.url);
  const mapa={};
  const contenido=new File(["%PDF-1.7\nprueba"],"prueba.pdf",{type:"application/pdf"});
  let entrega;
  if (conDatos) {
    const a=await admin.collection("investigadores").create({nombre:"Prueba",email,password,passwordConfirm:password});
    await cuenta.collection("investigadores").authWithPassword(email,password);
    mapa[a.id]="nuevousuario123";
    entrega=await admin.collection("resumenes").create({investigador:a.id,titulo:"Prueba",autores:["Firma"],
      area:"Hidrometalurgia y pirometalurgia",claveEnvio:crypto.randomUUID(),huella:"0".repeat(64),documento:contenido});
    const informe=await inventario(admin,"otra",pb.clave);
    assert.deepEqual(informe.problemas,["version","conciliacion"]);
    assert.ok(!JSON.stringify(informe).includes(email) && !JSON.stringify(informe).includes(pb.clave));
  }
  const antigua=cuenta.authStore.token;
  await pb.detener();
  await cp(join(pb.dir,"datos"),join(pb.dir,"copia"),{recursive:true});
  for (const archivo of ["1797552000_roles.js","1797638400_areas.js","1797724800_altas_admin.js","1797811200_bajas.js","1797897600_nombre.js"]) {
    await copyFile(join("pb_migrations",archivo),join(pb.migraciones,archivo));
  }
  if(conDatos) await assert.rejects(pb.iniciar("copia"),/conciliar identidades/);
  await pb.iniciar("copia",mapa);
  const despues=await inventario(admin,"0.40.6",pb.clave);
  assert.deepEqual(despues.problemas,["google"]);
  assert.equal(despues.totales.users,Number(conDatos));
  if(conDatos){
    await assert.rejects(cuenta.collection("users").authRefresh());
    cuenta.authStore.save(antigua);
    await assert.rejects(cuenta.collection("investigadores_legacy").authRefresh());
    await cuenta.collection("users").authWithPassword(email,password);
    assert.equal(cuenta.authStore.record.id,mapa[entrega.investigador]);
    const actual=await cuenta.collection("resumenes").getOne(entrega.id);
    assert.deepEqual(actual,entrega);
    const token=await cuenta.files.getToken();
    assert.deepEqual(await (await fetch(cuenta.files.getURL(actual,actual.documento,{token}))).arrayBuffer(),await contenido.arrayBuffer());
    // Conservar por separado las escrituras posteriores al respaldo.
    const posterior=await admin.collection("investigadores").update(entrega.investigador,{pais:"Argentina"});
    await pb.detener();
    await cp(join(pb.dir,"copia"),join(pb.dir,"posterior"),{recursive:true,errorOnExist:true,force:false});
    const incremental=pb.migraciones;
    pb.migraciones=join(pb.dir,"sin-migraciones");
    await mkdir(pb.migraciones);
    await pb.iniciar("datos");
    assert.equal((await admin.collections.getOne("investigadores")).type,"auth");
    assert.deepEqual(await admin.collection("resumenes").getOne(entrega.id),entrega);
    await pb.detener();
    pb.migraciones=incremental;
    await pb.iniciar("posterior");
    assert.deepEqual(await admin.collection("investigadores").getOne(posterior.id),posterior);
    assert.deepEqual(await admin.collection("resumenes").getOne(entrega.id),entrega);
  }
});
