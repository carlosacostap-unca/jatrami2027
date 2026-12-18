import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { esquema, diferencias } from "../scripts/esquema-pocketbase.mjs";

test("El MCP de uso diario solo ofrece consultas y no expone claves", async t => {
  const cliente = new Client({ name: "prueba-local", version: "1.0.0" });
  t.after(() => cliente.close());
  await cliente.connect(new StdioClientTransport({
    command: process.execPath, args: ["scripts/mcp-pocketbase.mjs"],
  }));
  const { tools } = await cliente.listTools();
  assert.deepEqual(tools.map(h => h.name).sort(), ["health","totales","verificar_colecciones","whoami"]);
  assert.ok(tools.every(h => h.annotations.readOnlyHint));
  const intento = await cliente.callTool({ name: "configurar_colecciones", arguments: {} });
  assert.equal(intento.isError, true);
});

test("La verificación del esquema detecta cambios sin devolver los valores de las reglas", () => {
  const clave = randomBytes(32).toString("hex");
  const [cuentas, perfiles, trabajos] = esquema(clave, "cuentas_test","perfil_test");
  assert.deepEqual(diferencias(cuentas, cuentas), []);
  assert.deepEqual(diferencias(trabajos, trabajos), []);
  const ajeno = structuredClone(perfiles);
  ajeno.fields[0].collectionId="otra";
  assert.deepEqual(diferencias(ajeno,perfiles),["usuario.collectionId"]);
  const modificado = structuredClone(trabajos);
  modificado.createRule = "";
  modificado.indexes = [];
  modificado.fields.find(f => f.name === "documento").protected = false;
  assert.deepEqual(diferencias(modificado, trabajos), ["createRule","documento.protected","idx_intento"]);
});
