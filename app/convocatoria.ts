export const limite = 10 * 1024 * 1024;
export const zona = "America/Argentina/Catamarca";
const dia = new Intl.DateTimeFormat("sv-SE", { timeZone: zona });
const mensajes = {
  pendiente: "La carga de resúmenes aún no está habilitada.",
  abierta: "La recepción de resúmenes está abierta.",
  suspendida: "La recepción está suspendida temporalmente. Volvé a intentarlo más tarde.",
  cerrada: "La recepción de resúmenes está cerrada.",
};

export function convocatoria(ahora = Date.now(), env = process.env) {
  const instante = (valor = "") =>
    /^\d{4}-\d\d-\d\dT00:00:00-03:00$/.test(valor) &&
      Number.isFinite(Date.parse(valor)) && dia.format(Date.parse(valor)) === valor.slice(0, 10)
      ? Date.parse(valor) : NaN;
  const desde = instante(env.RECEPCION_DESDE);
  const hasta = instante(env.RECEPCION_HASTA);
  const valido = desde < hasta && !!env.POCKETBASE_URL && !!env.APP_ORIGIN;
  const estado = !valido ? "pendiente"
    : ahora >= hasta ? "cerrada"
    : env.RECEPCION === "suspendida" ? "suspendida"
    : ahora >= desde && env.RECEPCION === "abierta" ? "abierta" : "pendiente";
  return {
    estado, mensaje: mensajes[estado],
    ahora,
    proximoCambio: !valido || ahora >= hasta ? null : ahora < desde ? desde : hasta,
    primero: valido ? dia.format(desde) : "2026-12-21",
    ultimo: valido ? dia.format(hasta - 1) : "2027-03-15",
  };
}
