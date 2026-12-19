import test from "node:test";
import assert from "node:assert/strict";
import { createServer, request } from "node:http";
import { once } from "node:events";
import { chromium } from "playwright-core";
import { instancia, puertoLibre } from "./instancia.mjs";
import { sitio } from "./sitio.mjs";
import { formulario, archivos } from "./documentos.mjs";

test("Estado de la convocatoria en portada, circular y calendario", async t => {
  const pb = await instancia(t);
  const navegador = await chromium.launch({channel:"chrome"});
  t.after(() => navegador.close());
  const pagina = await navegador.newPage();
  pagina.setDefaultTimeout(6000);
  for (const [env,mensaje] of [
    [{RECEPCION:"pendiente"},"La carga de resúmenes aún no está habilitada."],
    [{},"La recepción de resúmenes está abierta."],
    [{RECEPCION:"suspendida"},"La recepción está suspendida temporalmente."],
    [{RECEPCION_DESDE:"2020-01-01T00:00:00-03:00",RECEPCION_HASTA:"2021-01-01T00:00:00-03:00"},"La recepción de resúmenes está cerrada."],
  ]) {
    const {url,detener} = await sitio(t,pb,env);
    const plantilla="/plantilla-resumen-jatrami-2027.docx";
    const doc=await fetch(url+plantilla);
    assert.equal(doc.status,200);
    assert.match(doc.headers.get("content-type"),/^application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document/);
    await doc.body.cancel();
    const ics = await (await fetch(url+"/jatrami-2027.ics")).text();
    for (const ruta of ["/","/circular"]) {
      await pagina.goto(url+ruta);
      await pagina.getByText(mensaje,{exact:false}).first().waitFor();
      assert.equal(await pagina.locator(`a[download][href="${plantilla}"]`).count(),1);
      await pagina.getByText(/250 palabras en español, inglés o portugués.*un solo título/).waitFor();
      const enlaces = pagina.locator('a[href^="mailto:"]');
      assert.equal(await enlaces.count(),ruta === "/" ? 2 : 1);
      assert.equal(await pagina.locator('a[href="mailto:comiteorganizador-jatrami@tecno.unca.edu.ar"]').count(),1);
      assert.equal(await pagina.getByText(/Producción sustentable de litio/).count(),1);
      assert.equal(await pagina.getByText(/Trabajos finales o de investigación de estudiantes/).count(),0);
      assert.equal(await pagina.locator('#resumenes a[href^="mailto:"]').count(),0);
      assert.equal(await pagina.locator('a[href*="?subject="]').count(),0);
      assert.equal(await pagina.locator('.portal-link a[href="/portal"]').count(),1);
      if (ruta === "/") {
        const dias = await pagina.locator("time").evaluateAll(lista => lista.map(t => t.dateTime));
        assert.equal(dias.length,4);
        for (const d of dias) assert.ok(ics.includes("DTSTART;VALUE=DATE:"+d.replaceAll("-","")));
      } else {
        const archivo = "/primera-circular-jatrami-2027.pdf";
        assert.equal(await pagina.locator(`a[download][href="${archivo}"]`).count(),1);
        assert.equal(await pagina.locator(`a:not([download])[href="${archivo}"]`).count(),1);
        const pdf = await fetch(url+archivo);
        assert.equal(pdf.status,200);
        assert.match(pdf.headers.get("content-type"),/^application\/pdf/);
      }
    }
    await detener();
  }
});

test("El proxy expone solo Next.js y limita el formulario a 11 MiB", async t => {
  const pb = await instancia(t);
  const port = await puertoLibre();
  const origen = "http://127.0.0.1:" + port;
  const {url} = await sitio(t,pb,{APP_ORIGIN:origen});
  const proxy = createServer((req,res) => {
    if (Number(req.headers["content-length"]) > 11 * 1024 ** 2) {
      req.resume();
      req.on("end", () => res.writeHead(413).end());
      return;
    }
    const salida = request(url+req.url,{method:req.method,headers:req.headers}, r => {
      res.writeHead(r.statusCode,r.headers);
      r.pipe(res);
    });
    req.pipe(salida);
  }).listen(port,"127.0.0.1");
  t.after(() => proxy.close());
  await once(proxy,"listening");
  for (const ruta of ["/api/collections/resumenes/records","/api/collections/investigadores/records",
    "/api/collections/users/records","/api/collections/cambios_roles/records","/api/batch","/_/"])
    assert.equal((await fetch(origen+ruta)).status,404);
  const post = (ruta,body,cookie="") => fetch(origen+ruta,{
    method:"POST",headers:{origin:origen,cookie},body,
  });
  const email = crypto.randomUUID()+"@example.org", password = crypto.randomUUID();
  assert.equal((await post("/api/registro",JSON.stringify({email,password,nombre:"Ana",passwordConfirm:password}))).status,201);
  const ingreso = await post("/api/sesion",JSON.stringify({email,password}));
  const cookie = ingreso.headers.get("set-cookie").split(";")[0];
  const [pdf,word] = await archivos();
  const contenido = Buffer.from(await pdf.arrayBuffer());
  const corte = contenido.indexOf("startxref");
  const maximo = new File([contenido.subarray(0,corte),Buffer.alloc(10485760-pdf.size,32),contenido.subarray(corte)],"limite.pdf",{type:"application/pdf"});
  const ruta = "/api/resumenes";
  assert.equal((await post(ruta,formulario(maximo),cookie)).status,201);
  const [,docx] = await archivos(10485760-word.size);
  assert.equal(docx.size,10485760);
  assert.equal((await post(ruta,formulario(docx),cookie)).status,201);
  assert.equal((await post(ruta,Buffer.alloc(11*1024**2+1),cookie)).status,413);
});
