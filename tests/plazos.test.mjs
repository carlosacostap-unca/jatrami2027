import { convocatoria } from "../app/convocatoria.ts";
import assert from "node:assert/strict";
import test from "node:test";

test("Apertura inclusiva y cierre exclusivo de Catamarca", () => {
  const config = { RECEPCION:"abierta", POCKETBASE_URL:"http://localhost:8090",
    APP_ORIGIN:"https://example.org", RECEPCION_DESDE:"2026-12-21T00:00:00-03:00",
    RECEPCION_HASTA:"2027-03-16T00:00:00-03:00" };
  const abre = Date.parse("2026-12-21T12:00:00+09:00");
  const cierra = Date.parse("2027-03-16T03:00:00Z");
  for (const [hora,estado] of [[abre-1,"pendiente"],[abre,"abierta"],[cierra-1,"abierta"],[cierra,"cerrada"]])
    assert.equal(convocatoria(hora,config).estado,estado);
  assert.equal(convocatoria(abre-1,config).proximoCambio,abre);
  assert.equal(convocatoria(abre,config).proximoCambio,cierra);
  assert.equal(convocatoria(cierra,config).proximoCambio,null);
  assert.equal(convocatoria(abre,{...config,RECEPCION_HASTA:""}).proximoCambio,null);
  assert.equal(convocatoria(abre,config).ultimo,"2027-03-15");
  for (const clave of Object.keys(config))
    assert.equal(convocatoria(abre,{...config,[clave]:""}).estado,"pendiente");
  assert.equal(convocatoria(abre,{...config,RECEPCION:"suspendida"}).estado,"suspendida");
});
