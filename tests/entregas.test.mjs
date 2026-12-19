import test from "node:test";
import assert from "node:assert/strict";
import { cp } from "node:fs/promises";
import { join } from "node:path";
import { instancia } from "./instancia.mjs";
import { sitio } from "./sitio.mjs";
import { archivos, formulario } from "./documentos.mjs";

test("Validación, comprobantes, concurrencia, privacidad y recuperación", async t => {
  const pb = await instancia(t);
  const {solicitar,cuenta} = await sitio(t,pb);
  const {cookie} = await cuenta("Ana");
  const otro = await cuenta("Beto");
  const ruta = "/api/resumenes";
  const [pdf,word] = await archivos();
  const enviar = body => solicitar(ruta,cookie,body);
  const listar = async () => (await (await solicitar(ruta,cookie)).json()).trabajos;
  const clave = crypto.randomUUID();
  assert.equal((await solicitar(ruta,"",formulario(pdf))).status,401);
  for (const modificar of [
    f => f.set("titulo"," "), f => f.set("autor"," "), f => f.delete("autor"),
    f => f.set("investigador","otro"), f => f.set("area","inexistente"),
    f => f.set("area","Trabajos finales o de investigación de estudiantes"),
    f => f.delete("documento"), f => f.append("documento",pdf),
    f => f.set("documento",new File([],"vacio.pdf")),
    f => f.set("documento",new File([word],"archivo.pdf")),
    f => f.set("documento",new File([pdf],"archivo.docx")),
    f => f.set("documento",new File([new Uint8Array(10485761)],"archivo.pdf")),
  ]) {
    const form = formulario(pdf);
    modificar(form);
    assert.equal((await enviar(form)).status,400);
  }
  assert.deepEqual(await listar(),[]);
  const [uno,dos] = await Promise.all([enviar(formulario(pdf,clave)), enviar(formulario(pdf,clave))]);
  const entrega = await uno.json();
  assert.equal(uno.ok,true,entrega.error);
  assert.deepEqual(await dos.json(),entrega);
  assert.ok(entrega.id && entrega.created);
  assert.deepEqual(entrega.autores,["Ana","Bruno"]);
  assert.equal((await enviar(formulario(word,clave))).status,409);
  const cambio = formulario(pdf,clave);
  cambio.set("titulo","Otro título");
  assert.equal((await enviar(cambio)).status,409);
  const litio = "Producción sustentable de litio: operación de pozos, procesamiento de salmueras y métodos de reinyección";
  const formLitio = formulario(word);
  formLitio.set("area",litio);
  const segunda = await enviar(formLitio);
  const recibo = await segunda.json();
  assert.equal(segunda.status,201,recibo.error);
  assert.equal(recibo.area,litio);
  assert.equal((await listar()).length,2);
  for (const [registro,archivo] of [[entrega,pdf],[recibo,word]]) {
    const enlace = ruta + "/" + registro.id;
    const r = await solicitar(enlace,cookie);
    assert.match(r.headers.get("cache-control"),/no-store/);
    assert.deepEqual(await r.arrayBuffer(),await archivo.arrayBuffer());
    assert.equal((await solicitar(enlace,otro.cookie)).status,404);
    assert.equal((await solicitar(enlace)).status,401);
  }
  await pb.detener();
  assert.equal((await enviar(formulario(pdf))).status,503);
  await cp(join(pb.dir,"datos"),join(pb.dir,"respaldo"),{recursive:true});
  await pb.iniciar("respaldo");
  const historial = await listar();
  assert.equal(historial.length,2);
  assert.deepEqual(await (await enviar(formulario(pdf,clave))).json(),entrega);
  for (const [config,estado] of [
    [{RECEPCION:"suspendida"},"suspendida"],
    [{RECEPCION_HASTA:""},"pendiente"],
    [{RECEPCION_DESDE:"2020-01-01T00:00:00-03:00",RECEPCION_HASTA:"2021-01-01T00:00:00-03:00"},"cerrada"],
  ]) {
    const sitioAlterno = await sitio(t,pb,config);
    const pedir = body => sitioAlterno.solicitar(ruta,cookie,body);
    assert.equal((await pedir(formulario(pdf))).status,403);
    assert.deepEqual(await (await pedir(formulario(pdf,clave))).json(),entrega);
    const datos = await (await pedir()).json();
    assert.equal(datos.convocatoria.estado,estado);
    assert.deepEqual(datos.trabajos,historial);
    for (const [registro,archivo] of [[entrega,pdf],[recibo,word]]) {
      const r = await sitioAlterno.solicitar(ruta+"/"+registro.id,cookie);
      assert.deepEqual(await r.arrayBuffer(),await archivo.arrayBuffer());
    }
    await sitioAlterno.detener();
  }
});
