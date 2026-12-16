import assert from "node:assert/strict";
import { iniciar, puertoLibre } from "./instancia.mjs";

export async function sitio(t, pb, variables = {}) {
  const port = await puertoLibre();
  const url = "http://127.0.0.1:" + port;
  const detener = await iniciar(process.execPath, [
    "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port),
  ], url, {
    NODE_ENV: "production", NEXT_TELEMETRY_DISABLED:"1",
    APP_ORIGIN:url, POCKETBASE_URL:pb.url, PB_PORTAL_KEY:pb.clave, RECEPCION:"abierta",
    RECEPCION_DESDE:"2026-01-01T00:00:00-03:00", RECEPCION_HASTA:"2030-01-01T00:00:00-03:00",
    ...variables,
  });
  t.after(detener);
  function solicitar(ruta, cookie = "", body, method = body ? "POST" : "GET") {
    const headers = { origin:url, cookie };
    if (body && !(body instanceof FormData)) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(body);
    }
    return fetch(url + ruta, { method, headers, body });
  }
  async function cuenta(nombre) {
    const email = crypto.randomUUID() + "@example.org";
    const password = crypto.randomUUID();
    const alta = {nombre,email,password,passwordConfirm:password};
    assert.equal((await solicitar("/api/registro","",alta)).status,201);
    const ingreso = await solicitar("/api/sesion","",{email,password});
    assert.equal(ingreso.status,200);
    const valor = ingreso.headers.get("set-cookie");
    assert.match(valor,/HttpOnly/i);
    assert.match(valor,/SameSite=lax/i);
    return {cookie:valor.split(";")[0],alta};
  }
  return {url, solicitar, cuenta, detener};
}
