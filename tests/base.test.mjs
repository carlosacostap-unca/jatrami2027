import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import PocketBase from "pocketbase";
import { areas } from "../app/jornadas.ts";
import { instancia } from "./instancia.mjs";

test("Migración y permisos de cuentas y documentos", async t => {
  const {dir, url, clave} = await instancia(t);
  const portal = {headers: {"X-Jatrami-Portal":clave}};
  const denegado = promesa => assert.rejects(promesa, e => [400,401,403,404].includes(e.status));
  const db = new DatabaseSync(join(dir, "datos", "data.db"), {readOnly: true});
  try {
    const {fields} = db.prepare("SELECT fields FROM _collections WHERE name='resumenes'").get();
    const campos = JSON.parse(fields);
    assert.deepEqual(campos.find(c => c.name === "area").values, areas);
    assert.equal(campos.find(c => c.name === "documento").protected, true);
    assert.equal(campos.find(c => c.name === "investigador").type, "relation");
    assert.ok(db.prepare("SELECT sql FROM sqlite_master WHERE name='idx_intento'").get().sql.includes("UNIQUE"));
  } finally { db.close(); }

  const [a,b,visita] = [1,2,3].map(() => new PocketBase(url));
  for (const pb of [a,b]) {
    const email = crypto.randomUUID() + "@example.org";
    const password = crypto.randomUUID();
    const alta = {roles:["investigador"],name:"Prueba",email,password,passwordConfirm:password};
    await denegado(pb.collection("users").create(alta));
    await denegado(pb.collection("users").create({...alta,roles:["administrador"]},portal));
    await pb.collection("users").create(alta,portal);
    await pb.collection("users").authWithPassword(email,password);
  }
  const titular=a.authStore.record.id;
  const uid=(await a.collection("investigadores").create({usuario:titular},portal)).id;
  assert.notEqual(uid,titular);
  await denegado(b.collection("investigadores").getOne(uid));
  await denegado(b.collection("investigadores").update(uid,{pais:"AR"},portal));
  await denegado(a.collection("investigadores").update(uid,{usuario:b.authStore.record.id},portal));
  await denegado(a.collection("users").update(titular,{roles:["administrador"],versionRoles:1},portal));
  const nombre={name:"Ada Fernández"};
  await denegado(a.collection("users").update(titular,nombre));
  await denegado(b.collection("users").update(titular,nombre,portal));
  for (const extra of [{roles:["administrador"]},{"roles+":"evaluador"},{versionRoles:1},
    {email:"otra@example.org"},{emailVisibility:false},{verified:true}])
    await denegado(a.collection("users").update(titular,{...nombre,...extra},portal));
  assert.equal((await a.collection("users").update(titular,nombre,portal)).name,nombre.name);
  const datos = {investigador:uid,titulo:"Prueba",autores:["Firma"],area:areas[0],
    claveEnvio:crypto.randomUUID(),huella:"0".repeat(64),
    documento:new File(["%PDF-1.7\n"],"a.pdf",{type:"application/pdf"})};
  await denegado(a.collection("resumenes").create(datos));
  const registro = await a.collection("resumenes").create(datos,portal);
  assert.equal((await a.collection("investigadores").getOne(uid)).id,uid);
  for (const cliente of [visita,b,a]) {
    const trabajos = cliente.collection("resumenes");
    if (cliente !== a) {
      await denegado(cliente.collection("users").getOne(titular));
      await denegado(trabajos.create(datos,portal));
      await denegado(trabajos.getOne(registro.id));
    }
    assert.equal((await cliente.collection("users").getList()).totalItems,0);
    assert.equal((await trabajos.getList()).totalItems,cliente === a ? 1 : 0);
    await denegado(trabajos.update(registro.id,{titulo:"Cambio"}));
    await denegado(trabajos.delete(registro.id));
    const token = cliente === visita ? "" : await cliente.files.getToken();
    const descarga = await fetch(cliente.files.getURL(registro,registro.documento,{token}));
    assert.equal(descarga.ok,cliente === a);
  }
});
