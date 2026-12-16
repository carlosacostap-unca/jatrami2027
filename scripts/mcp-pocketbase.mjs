import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { esquema, diferencias } from "./esquema-pocketbase.mjs";

const origen = "https://pb-jatrami2027.epixum.com";
const nombres = ["investigadores", "resumenes"];
const server = new McpServer({ name: "pocketbase-jatrami2027", version: "1.0.0" });
class ErrorSeguro extends Error {}

async function api(ruta, token, datos) {
  const r = await fetch(origen + "/api/" + ruta, {
    method: datos ? "POST" : "GET",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: token } : {}) },
    body: datos ? JSON.stringify(datos) : undefined,
    redirect: "error", signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw new ErrorSeguro("PocketBase devolvió HTTP " + r.status + " en " + ruta.split("?")[0]);
  return r.json();
}

async function salud() {
  if ((await api("health")).code !== 200) throw new ErrorSeguro("PocketBase no está disponible.");
  return { origen, disponible: true };
}

async function conectar() {
  const env = parseEnv(readFileSync(new URL("../.env.local", import.meta.url), "utf8"));
  const { PB_SUPERUSER_EMAIL: identity, PB_SUPERUSER_PASSWORD: password, PB_PORTAL_KEY: clave } = env;
  if (env.POCKETBASE_URL?.replace(/\/$/, "") !== origen || !identity || !password)
    throw new ErrorSeguro("Revisá el origen y las credenciales de JATRAMI en .env.local.");
  await salud();
  const { token, record } = await api("collections/_superusers/auth-with-password", null, { identity, password });
  if (!token || record?.collectionName !== "_superusers" ||
      record.email?.toLowerCase() !== identity.toLowerCase())
    throw new ErrorSeguro("No se pudo confirmar la identidad administrativa.");
  return { clave, consultar: (ruta, datos) => api(ruta, token, datos) };
}

async function colecciones(crear = false) {
  const { consultar, clave } = await conectar();
  if (!/^[a-f0-9]{64}$/.test(clave)) throw new ErrorSeguro("Revisá PB_PORTAL_KEY en .env.local.");
  const { items, totalItems } = await consultar("collections?perPage=500");
  if (items.length !== totalItems) throw new ErrorSeguro("El listado de colecciones está incompleto.");
  const existentes = nombres.map(nombre => items.find(c => c.name === nombre));
  if (crear && existentes[1] && !existentes[0])
    throw new ErrorSeguro("Ya hay resúmenes sin la colección de investigadores. Revisá la relación.");
  const resultado = {};
  for (const [i, nombre] of nombres.entries()) {
    const esperado = esquema(clave, existentes[0]?.id)[i];
    if (esperado.name !== nombre) throw new ErrorSeguro("Migración inesperada.");
    let creada = false;
    if (crear && !existentes[i]) {
      await consultar("collections", esperado);
      existentes[i] = await consultar("collections/" + nombre);
      creada = true;
    }
    const actual = existentes[i];
    const problemas = diferencias(actual, esperado);
    resultado[nombre] = { existe: !!actual, creada, diferencias: problemas };
    if (!problemas.length) {
      resultado[nombre].campos = esperado.fields.map(({ name, type, maxSize, protected: protegido, values }) =>
        ({ nombre: name, tipo: type, maxSize, protegido, opciones: values?.length }));
    }
    if (crear && problemas.length) throw new ErrorSeguro(
      "Se detuvo la configuración en " + nombre + ". Revisá " + problemas.join(", "));
  }
  return resultado;
}

function herramienta(nombre, descripcion, ejecutar, escritura = false) {
  server.registerTool(nombre, {
    description: descripcion,
    inputSchema: escritura ? { confirmar: z.literal("crear-faltantes-jatrami2027") } : {},
    annotations: { readOnlyHint: !escritura, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async () => {
    try {
      return { content: [{ type: "text", text: JSON.stringify(await ejecutar()) }] };
    } catch (error) {
      // Nunca transmitir respuestas crudas, excepciones del SDK, tokens o reglas.
      return { isError: true, content: [{ type: "text", text: error instanceof ErrorSeguro
        ? error.message : "Error de conexión o configuración de PocketBase JATRAMI." }] };
    }
  });
}

herramienta("health", "Comprueba la disponibilidad del PocketBase de JATRAMI.", salud);
herramienta("whoami", "Confirma la identidad administrativa local sin revelar datos personales.", async () => {
  await conectar();
  return { origen, rol: "_superusers", identidadVerificada: true };
});
herramienta("verificar_colecciones", "Compara campos, permisos e índices con la migración de JATRAMI.", () => colecciones());
herramienta("totales", "Cuenta investigadores y resúmenes sin devolver registros ni archivos.", async () => {
  const { consultar } = await conectar();
  const totales = {};
  for (const nombre of nombres) {
    const pagina = await consultar("collections/" + nombre + "/records?perPage=1&fields=totalItems");
    if (!Number.isSafeInteger(pagina.totalItems)) throw new ErrorSeguro("Total no disponible.");
    totales[nombre] = pagina.totalItems;
  }
  return totales;
});
if (process.argv.includes("--configurar")) {
  herramienta("configurar_colecciones", "Crea solo las colecciones faltantes de JATRAMI. Requiere respaldo previo.",
    () => colecciones(true), true);
}
await server.connect(new StdioServerTransport());
