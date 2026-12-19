import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { join } from "node:path";
import { text } from "node:stream/consumers";
import { chromium } from "playwright-core";
import PocketBase from "pocketbase";
import { instancia } from "./instancia.mjs";
import { sitio } from "./sitio.mjs";
import { inicializar, inventario } from "../scripts/operaciones.mjs";

test("Google crea un investigador y permite volver a ingresar con la misma cuenta", async t => {
  const pb = await instancia(t);
  const callback = pb.url + "/api/oauth2-redirect";
  const perfil = { sub:"id-google-prueba", name:"Ana Núñez", email:"ana@example.org", email_verified:true };
  const codigos = new Map();
  const secreto = crypto.randomUUID();
  const basic = "Basic " + Buffer.from("demo:" + secreto).toString("base64");
  let canjes = 0;
  const proveedor = createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    if (req.url === "/token") {
      const datos = new URLSearchParams(await text(req));
      if (datos.get("client_secret") !== secreto && req.headers.authorization !== basic)
        return res.writeHead(400).end(JSON.stringify({error:"invalid_client"}));
      const desafio = createHash("sha256").update(datos.get("code_verifier") ?? "").digest("base64url");
      if (datos.get("redirect_uri") === callback && codigos.get(datos.get("code")) === desafio) {
        codigos.delete(datos.get("code"));
        canjes++;
        return res.end(JSON.stringify({ access_token:"prueba-privada", token_type:"Bearer", expires_in:3600 }));
      }
    }
    if (req.url === "/perfil" && req.headers.authorization === "Bearer prueba-privada")
      return res.end(JSON.stringify(perfil));
    res.writeHead(400).end("{}");
  });
  await new Promise(resolve => proveedor.listen(0,"127.0.0.1",resolve));
  t.after(() => proveedor.close());
  const origen = "http://127.0.0.1:" + proveedor.address().port;
  const password = pb.password;
  const admin = new PocketBase(pb.url);
  await admin.collection("_superusers").authWithPassword("admin@example.org",password);
  const { url, solicitar, cuenta } = await sitio(t,pb,{ POCKETBASE_PUBLIC_URL:pb.url });
  const ruta = "/api/sesion/google";
  const state = crypto.randomUUID();
  assert.equal((await solicitar(ruta,"",{state})).status,503);
  const coleccion = await admin.collections.update("users", { oauth2: {
    enabled:true, providers:[{ name:"google", clientId:"demo", clientSecret:secreto,
      tokenURL:origen+"/token", userInfoURL:origen+"/perfil" }],
  }});
  assert.equal(coleccion.oauth2.mappedFields.name,"name");
  const inicio = await solicitar(ruta,"",{state});
  assert.equal(inicio.status,200);
  const cookie = inicio.headers.get("set-cookie");
  assert.equal((await solicitar(ruta,"",{state,roles:["administrador"]})).status,400);
  assert.equal((await solicitar(ruta,cookie.split(";")[0],{state,code:"ajeno",roles:["evaluador"]},"PUT")).status,400);
  assert.match(cookie,/HttpOnly/);
  assert.match(cookie,/SameSite=strict/i);
  assert.equal((await solicitar(ruta,cookie.split(";")[0],{state:crypto.randomUUID(),code:"ajeno"},"PUT")).status,400);
  assert.equal((await solicitar(ruta,"",{state,code:"sin-cookie"},"PUT")).status,400);
  const externo = await fetch(url+ruta,{method:"POST",headers:{origin:"https://example.org"},body:JSON.stringify({state})});
  assert.equal(externo.status,403);
  assert.equal(canjes,0);

  const navegador = await chromium.launch({channel:"chrome"});
  t.after(() => navegador.close());
  const contexto = await navegador.newContext();
  const pagina = await contexto.newPage();
  pagina.setDefaultTimeout(8000);
  let cancelar = true;
  await contexto.route("https://accounts.google.com/**", async route => {
    const params = new URL(route.request().url()).searchParams;
    const destino = new URL(callback);
    if (params.get("redirect_uri") !== callback || params.get("code_challenge_method") !== "S256")
      return route.abort();
    destino.searchParams.set("state",params.get("state"));
    if (cancelar) destino.searchParams.set("error","access_denied");
    else {
      const code = crypto.randomUUID();
      codigos.set(code,params.get("code_challenge"));
      destino.searchParams.set("code",code);
    }
    await route.fulfill({status:302,headers:{location:destino.href}});
  });
  const boton = name => pagina.getByRole("button",{name,exact:true});
  const acceso = boton("Continuar con Google");
  const respuestas = [];
  await pagina.route(url+ruta, async route => {
    if (route.request().method() !== "PUT") return route.continue();
    const response = await route.fetch();
    respuestas.push(await response.json());
    await route.fulfill({response});
  });
  await pagina.goto(url+"/portal");
  await acceso.click();
  await pagina.getByText(/No se completó el acceso con Google/).waitFor();
  assert.equal(canjes,0);
  cancelar = false;
  for (const width of [390,1366]) {
    // En 0.36.5 una lectura de detalle del esquema rompe el siguiente canje.
    if (canjes === 1) await inventario(admin,"0.36.5",pb.clave);
    await pagina.setViewportSize({width,height:900});
    if (width === 390) await boton("Crear una cuenta").click();
    await acceso.waitFor();
    assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth),width);
    if (process.env.CAPTURAS) await pagina.screenshot({path:join(process.env.CAPTURAS,"google"+width+".png")});
    const respuesta = pagina.waitForResponse(r => r.url() === url+ruta && r.request().method() === "PUT");
    await acceso.click();
    const r = await respuesta;
    assert.equal(r.status(),200);
    assert.deepEqual(respuestas.shift(),{ingreso:true});
    await pagina.getByText(perfil.name,{exact:true}).waitFor();
    await pagina.getByText("Todavía no presentaste resúmenes.").waitFor();
    const cookies = await contexto.cookies(url);
    assert.ok(cookies.some(c => c.name === "jatrami_sesion" && c.httpOnly));
    assert.ok(!cookies.some(c => c.name === "jatrami_google"));
    assert.equal(await pagina.evaluate(() => localStorage.getItem("pocketbase_auth")),null);
    await boton("Cerrar sesión").click();
    await acceso.waitFor();
  }
  assert.equal(canjes,2);
  const cuentas = await admin.collection("users").getFullList();
  assert.equal(cuentas.length,1);
  assert.equal(cuentas[0].email,perfil.email);
  assert.equal(cuentas[0].name,perfil.name);
  assert.ok(cuentas[0].verified);
  assert.deepEqual(cuentas[0].roles,["investigador"]);
  const fichas=await admin.collection("investigadores").getFullList();
  assert.equal(fichas.length,1);
  assert.equal(fichas[0].usuario,cuentas[0].id);

  // La persona invitada por el administrador conserva su cuenta y sus roles al vincular Google.
  const organizacion = await cuenta("Organización");
  const {id} = await (await solicitar("/api/sesion",organizacion.cookie)).json();
  await admin.collection("users").update(id,{verified:true});
  await inicializar(admin,id);
  perfil.sub = "id-google-existente";
  perfil.email = "existente@example.org";
  const alta = await solicitar("/api/admin/usuarios",organizacion.cookie,{
    nombre:"Evaluadora invitada", roles:["evaluador"], email:perfil.email, invitar:false,
  });
  assert.equal(alta.status,201);
  const previa = await alta.json();
  await acceso.click();
  await pagina.getByText("Evaluadora invitada",{exact:true}).waitFor();
  const vinculada = await admin.collection("users").getOne(previa.id);
  assert.equal(vinculada.email,perfil.email);
  assert.ok(vinculada.verified);
  assert.equal((await admin.collection("users").getFullList()).length,3);
  assert.equal(canjes,3);
  assert.deepEqual(vinculada.roles,["evaluador"]);
  await boton("Cerrar sesión").click();
  await acceso.waitFor();
  perfil.sub="sin-verificar";
  perfil.email="invalido@example.org";
  perfil.email_verified=false;
  await acceso.click();
  await pagina.getByRole("alert").waitFor();
  assert.equal((await admin.collection("users").getFullList()).length,3);
  assert.equal((await admin.collection("_externalAuths").getFullList()).length,2);
  assert.ok(!(await contexto.cookies(url)).some(c=>c.name==="jatrami_sesion"));
  const fallo=await solicitar(ruta,cookie.split(";")[0],{state,code:"codigo-invalido"},"PUT");
  assert.equal(fallo.status,400);
});
