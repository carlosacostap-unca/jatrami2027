import test from "node:test";
import assert from "node:assert/strict";
import { instancia } from "./instancia.mjs";
import { sitio } from "./sitio.mjs";
import { chromium } from "playwright-core";

test("Sesiones independientes, expiración, salida y caída del servicio", async t => {
  const pb = await instancia(t);
  const {url,solicitar,cuenta} = await sitio(t,pb);
  const a = await cuenta("Ana");
  const b = await cuenta("Bruno");
  const {email,password} = a.alta;
  for (const campo of [{nombre:" "},{email:"a"},{passwordConfirm:"x"},{verified:true},{roles:["administrador"]},{versionRoles:4}]) {
    assert.equal((await solicitar("/api/registro","",{...a.alta,...campo})).status,400);
  }
  assert.equal((await solicitar("/api/registro","",a.alta)).status,409);
  const externo = await fetch(url+"/api/sesion",{method:"DELETE",headers:{cookie:a.cookie,origin:"https://example.org"}});
  assert.equal(externo.status,403);
  const sesion = "/api/sesion";
  const nombres = await Promise.all([a,b,a,b].map(async u => (await (await solicitar(sesion,u.cookie)).json()).nombre));
  assert.deepEqual(nombres,["Ana","Bruno","Ana","Bruno"]);
  for (const cred of [{email,password:"invalida"},{email:"otra@example.org",password}]) {
    assert.equal((await solicitar(sesion,"",cred)).status,401);
  }
  for (const cookie of ["", "jatrami_sesion=x.eyJleHAiOjF9.x"]) {
    const r = await solicitar(sesion,cookie);
    assert.equal(r.status,401);
    assert.match(r.headers.get("set-cookie"),/Max-Age=0/i);
  }
  const browser = await chromium.launch({channel:"chrome"});
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(url);
  await page.goto(url+"/portal");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button",{name:"Ingresar"}).click();
  await page.getByText("Ana",{exact:true}).waitFor();
  await page.getByText("Cerrar sesión").click();
  await page.getByText("Iniciar sesión").waitFor();
  await page.goBack();
  await page.goForward();
  await page.getByText("Iniciar sesión").waitFor();
  assert.equal(await page.getByText("Ana",{exact:true}).count(),0);
  await pb.detener();
  assert.equal((await solicitar(sesion,a.cookie)).status,503);
  assert.equal((await solicitar(sesion,"",{email,password})).status,503);
  for (const ruta of ["/","/circular","/jatrami-2027.ics"]) assert.ok((await solicitar(ruta)).ok);
  await pb.iniciar();
  assert.equal((await solicitar(sesion,a.cookie)).status,200);
});
