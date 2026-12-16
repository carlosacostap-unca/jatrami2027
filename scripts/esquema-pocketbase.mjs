import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// Adaptador para la migración local de confianza. No ejecuta código del cliente MCP ni del VPS.
const fuente = readFileSync(new URL("../pb_migrations/1797379200_recepcion.js", import.meta.url), "utf8");

export function esquema(clave, idCuenta) {
  if (!/^[a-f0-9]{64}$/.test(clave)) throw new Error("PB_PORTAL_KEY");
  const colecciones = [];
  class Collection {
    constructor(datos) { Object.assign(this, datos); }
    addIndex(nombre, unico, campos) {
      this.indexes = ["CREATE " + (unico ? "UNIQUE " : "") + "INDEX " + nombre +
        " ON " + this.name + " (" + campos + ")"];
    }
  }
  runInNewContext(fuente, {
    Collection,
    $os: { getenv: nombre => nombre === "PB_PORTAL_KEY" ? clave : "" },
    migrate(up) {
      up({ save(c) {
        colecciones.push(JSON.parse(JSON.stringify(c)));
        if (c.name === "investigadores") c.id = idCuenta;
      } });
    },
  }, { timeout: 1000 });
  return colecciones;
}

export function diferencias(actual, esperado) {
  if (!actual) return ["ausente"];
  const fallos = [];
  // Comparar únicamente propiedades declaradas. PocketBase agrega campos del sistema.
  function comparar(obj, modelo, ruta) {
    for (const [campo, valor] of Object.entries(modelo)) {
      const real = obj?.[campo];
      if (valor && typeof valor === "object" && !Array.isArray(valor)) {
        comparar(real, valor, ruta + campo + ".");
      } else if (JSON.stringify(real) !== JSON.stringify(valor)) {
        fallos.push(ruta + campo);
      }
    }
  }
  const { fields, indexes, ...reglas } = esperado;
  comparar(actual, reglas, "");
  for (const campo of fields) {
    comparar(actual.fields.find(f => f.name === campo.name), campo, campo.name + ".");
  }
  const normalizar = sql => sql.replace(/[`"\s;]/g, "").toLowerCase();
  for (const sql of indexes ?? []) {
    if (!actual.indexes.some(i => normalizar(i) === normalizar(sql))) fallos.push("idx_intento");
  }
  return fallos;
}
