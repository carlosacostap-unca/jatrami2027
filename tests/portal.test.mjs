import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { instancia } from "./instancia.mjs";
import { sitio } from "./sitio.mjs";
import { archivos } from "./documentos.mjs";

test("Portal completo con PDF y DOCX en escritorio y móvil", async t => {
  const pb = await instancia(t);
  const {url} = await sitio(t,pb);
  const browser = await chromium.launch({channel:"chrome"});
  t.after(() => browser.close());
  const plantilla = await readFile("public/plantilla-resumen-jatrami-2027.docx");
  for (const width of [1366,390]) {
    const page = await browser.newPage({ viewport:{width,height:900}, timezoneId:"Asia/Tokyo" });
    page.setDefaultTimeout(7000);
    const boton = name => page.getByRole("button",{name,exact:true});
    const campo = label => page.getByLabel(label,{exact:true});
    const descargarPlantilla = async () => {
      await page.getByText(/250 palabras en español, inglés o portugués.*un solo título/).waitFor();
      const [descarga] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("link",{name:"Descargar plantilla (DOCX)",exact:true}).click(),
      ]);
      assert.equal(descarga.suggestedFilename(),"plantilla-resumen-jatrami-2027.docx");
      assert.ok((await readFile(await descarga.path())).equals(plantilla));
    };
    const captura = async nombre => {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width);
      if (process.env.CAPTURAS) await page.screenshot({path:join(process.env.CAPTURAS,nombre+width+".png"),fullPage:true});
    };
    const correo = crypto.randomUUID()+"@example.org";
    const clave = crypto.randomUUID();
    const ingresar = async () => {
      await campo("Correo electrónico").fill(correo);
      await campo("Contraseña").fill(clave);
      await boton("Ingresar").click();
      await boton("Nuevo resumen").waitFor();
    };
    await page.goto(url);
    await page.getByText("La recepción de resúmenes está abierta.").waitFor();
    if (width < 800) await boton("Abrir menú").click();
    await page.getByRole("link",{name:"Investigadores",exact:true}).click();
    await boton("Crear una cuenta").click();
    await campo("Nombre completo").fill("Ana Fernández");
    await campo("Correo electrónico").fill(correo);
    await campo("Contraseña").fill(clave);
    await campo("Confirmar contraseña").fill(clave);
    await captura("registro");
    await boton("Registrarme").click();
    await page.getByText(/Cuenta creada/).waitFor();
    await ingresar();
    await page.getByText("Todavía no presentaste resúmenes.").waitFor();
    await descargarPlantilla();
    for (const archivo of await archivos()) {
      await boton("Nuevo resumen").click();
      await campo("Título del trabajo").fill("Recuperación de cobre");
      await descargarPlantilla();
      assert.equal(await campo("Título del trabajo").inputValue(),"Recuperación de cobre");
      await campo("Autor 1").fill("Ana Fernández");
      await boton("Agregar autor").press("Enter");
      await campo("Autor 2").fill("Juan García");
      await boton("Subir autor 2").press("Enter");
      assert.equal(await campo("Autor 1").inputValue(),"Juan García");
      await page.getByRole("combobox",{name:"Área temática"}).selectOption({index:1});
      const file = page.locator('input[type="file"]');
      await file.setInputFiles({name:"vacio.pdf",mimeType:"application/pdf",buffer:Buffer.alloc(0)});
      await boton("Enviar resumen").click();
      await page.getByText(/Seleccioná un PDF o DOCX/).waitFor();
      assert.equal(await campo("Título del trabajo").inputValue(),"Recuperación de cobre");
      const bytes = Buffer.from(await archivo.arrayBuffer());
      await file.setInputFiles({name:archivo.name,mimeType:archivo.type,buffer:bytes});
      await page.getByText(/Seleccioná un PDF o DOCX/).waitFor({state:"hidden"});
      await captura("formulario");
      await boton("Enviar resumen").click();
      await page.getByText("Comprobante de recepción").waitFor();
      await page.getByText("Juan García, Ana Fernández").waitFor();
      await page.getByText("Recibido",{exact:true}).waitFor();
      await page.getByText(/evaluación científica está pendiente/).waitFor();
      await page.getByText(/Catamarca/).first().waitFor();
      await captura("recibo");
      const [descarga] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("link",{name:/Descargar/}).click(),
      ]);
      assert.deepEqual(await readFile(await descarga.path()),bytes);
      await boton("Mis resúmenes").click();
      await boton("Nuevo resumen").waitFor();
    }
    await boton("Cerrar sesión").click();
    await ingresar();
    assert.equal(await boton("Ver comprobante").count(),2);
    await captura("lista");
    await boton("Ver comprobante").first().click();
    await page.getByText("Comprobante de recepción").waitFor();
    await page.close();
  }
});
