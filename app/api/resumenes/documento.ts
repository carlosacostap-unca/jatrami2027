import { PDFDocument } from "pdf-lib";
import { fromBufferPromise } from "yauzl";
import { SaxesParser } from "saxes";
import { createHash } from "node:crypto";
import { limite } from "../../convocatoria";
import { areas } from "../../jornadas";
import { ErrorPortal } from "../servicio";

async function esWord(bytes: Buffer) {
  const zip = await fromBufferPromise(bytes);
  let total = 0;
  const nombres = new Set<string>();
  let tipo = false, documento = false, cuerpo = false, relacion = false;
  try {
    if (zip.entryCount > 2000) return false;
    for await (const entrada of zip.eachEntry()) {
      const ruta = entrada.fileName;
      total += entrada.uncompressedSize;
      if (nombres.has(ruta) || entrada.isEncrypted() || total > 64 * 1024 ** 2 ||
          /vbaProject\.bin$/i.test(ruta)) return false;
      nombres.add(ruta);
      if (!["[Content_Types].xml","word/document.xml","_rels/.rels"].includes(ruta)) continue;
      const lector = new SaxesParser({ xmlns: true });
      lector.on("doctype", () => { throw Error("DTD"); });
      lector.on("opentag", tag => {
        if (ruta === "[Content_Types].xml" && tag.local === "Override" &&
            tag.attributes.PartName?.value === "/word/document.xml" &&
            tag.attributes.ContentType?.value === "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml")
          tipo = true;
        if (ruta === "_rels/.rels" && tag.local === "Relationship" &&
            tag.attributes.Type?.value.endsWith("/officeDocument") &&
            /^\/?word\/document\.xml$/.test(tag.attributes.Target?.value)) relacion = true;
        if (ruta === "word/document.xml" && [
          "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
          "http://purl.oclc.org/ooxml/wordprocessingml/main",
        ].includes(tag.uri)) {
          if (tag.local === "document") documento = true;
          if (tag.local === "body") cuerpo = true;
        }
      });
      const stream = await zip.openReadStreamPromise(entrada);
      stream.setEncoding("utf8");
      for await (const chunk of stream) lector.write(chunk);
      lector.close();
    }
    return tipo && documento && cuerpo && relacion;
  } finally { zip.close(); }
}

async function esPdf(bytes: Buffer) {
  if (!bytes.subarray(0, 8).toString().startsWith("%PDF-") ||
      !bytes.subarray(-1024).includes("%%EOF")) return false;
  const pdf = await PDFDocument.load(bytes, { throwOnInvalidObject: true, updateMetadata: false });
  return pdf.getPageCount() > 0;
}

export async function validar(form: FormData) {
  const unicos = ["titulo", "area", "claveEnvio", "documento"];
  if (Array.from(form.keys()).some(k => !unicos.includes(k) && k !== "autor") ||
      unicos.some(k => form.getAll(k).length !== 1))
    throw new ErrorPortal("Completá los campos y adjuntá un solo documento.");
  const texto = (v: FormDataEntryValue | null) => typeof v === "string" ? v.trim() : "";
  const titulo = texto(form.get("titulo"));
  const area = texto(form.get("area"));
  const autores = form.getAll("autor").map(texto);
  const claveEnvio = texto(form.get("claveEnvio"));
  if (!titulo || titulo.length > 500) throw new ErrorPortal("Revisá el título del trabajo.");
  if (!areas.includes(area)) throw new ErrorPortal("Elegí un área temática de la convocatoria.");
  if (!autores.length || autores.some(a => !a) || Buffer.byteLength(JSON.stringify(autores)) > 65536)
    throw new ErrorPortal("Revisá la lista de autores.");
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(claveEnvio))
    throw new ErrorPortal("Identificador de envío inválido.");
  const archivo = form.get("documento");
  if (!(archivo instanceof File) || !archivo.size || archivo.size > limite)
    throw new ErrorPortal("Adjuntá un archivo con contenido de hasta 10 MiB.");
  const extension = archivo.name.toLowerCase().split(".").pop();
  const pdf = extension === "pdf";
  const mime = pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const bytes = Buffer.from(await archivo.arrayBuffer());
  if (!archivo.name.includes(".") || (!pdf && extension !== "docx") ||
      ![mime,"","application/octet-stream"].includes(archivo.type) ||
      !await (pdf ? esPdf(bytes) : esWord(bytes)).catch(() => false))
    throw new ErrorPortal("Adjuntá un PDF o DOCX válido, sin contraseña y con la extensión correcta.");
  const huella = createHash("sha256").update(JSON.stringify([titulo,area,autores])).update(bytes).digest("hex");
  const documento = new File([bytes], "resumen." + extension, { type: mime });
  return { titulo, area, autores, claveEnvio, documento, huella };
}
