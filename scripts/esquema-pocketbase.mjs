import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { areas } from "../app/jornadas.ts";

// Adaptador para la migración local de confianza. No ejecuta código del cliente MCP ni del VPS.
const fuente = readFileSync(new URL("../pb_migrations/1797379200_recepcion.js", import.meta.url), "utf8");

export function esquemaAnterior(clave, idCuenta) {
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

const roles = readFileSync(new URL("../pb_migrations/1797552000_roles.js",import.meta.url),"utf8");

export function esquemaAntesDeBajas(clave, uid, perfilId) {
  const modelos = runInNewContext(roles + "\nesquemaRoles(clave,uid,perfilId)",
    { migrate() {}, clave, uid, perfilId }, {timeout:1000});
  const resultado = JSON.parse(JSON.stringify(modelos));
  resultado[0].fields.push({name:"email",required:true},{name:"name",required:true,max:180});
  const original = esquemaAnterior(clave,perfilId)[1];
  resultado[2].fields = original.fields;
  resultado[2].fields.find(c => c.name === "area").values = [...areas];
  resultado[2].indexes = original.indexes;
  return resultado;
}

const bajas = readFileSync(new URL("../pb_migrations/1797811200_bajas.js",import.meta.url),"utf8");

export function esquemaAntesDeNombre(clave, uid, perfilId) {
  const modelos = esquemaAntesDeBajas(clave,uid,perfilId);
  const [cuenta,perfil,entrega,historial] = modelos;
  const modelo = JSON.parse(JSON.stringify(runInNewContext(bajas+"\nesquemaBajas(admin)",
    {migrate() {},admin:cuenta.listRule},{timeout:1000})));
  cuenta.deleteRule = modelo.borrar;
  perfil.fields.find(f=>f.name==="usuario").cascadeDelete = true;
  entrega.fields.find(f=>f.name==="investigador").cascadeDelete = true;
  historial.fields = historial.fields.map(f=>f.name==="destinatario"?modelo.destinatario:f);
  historial.fields.find(f=>f.name==="origen").values = modelo.origenes;
  historial.createRule = modelo.crear;
  modelos.push({...modelo.vista,fields:[],indexes:[]});
  return modelos;
}

const nombre = readFileSync(new URL("../pb_migrations/1797897600_nombre.js",import.meta.url),"utf8");

export function esquema(clave, uid, perfilId) {
  const modelos = esquemaAntesDeNombre(clave,uid,perfilId);
  modelos[0].updateRule = runInNewContext(nombre+"\nreglaNombre(clave,anterior)",
    {migrate() {},clave,anterior:modelos[0].updateRule},{timeout:1000});
  return modelos;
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
    if (!actual.indexes.some(i => normalizar(i) === normalizar(sql))) fallos.push(sql.match(/idx_\w+/)?.[0] ?? "indice");
  }
  return fallos;
}
