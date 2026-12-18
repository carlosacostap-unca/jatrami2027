import { PDFDocument } from "pdf-lib";
import { ZipFile } from "yazl";
import { buffer } from "node:stream/consumers";
import { areas } from "../app/jornadas.ts";

export async function archivos(relleno = 0) {
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText("Resumen de prueba");
  const zip = new ZipFile();
  const mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  zip.addBuffer(Buffer.from(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="${mime}.main+xml"/></Types>`),"[Content_Types].xml");
  zip.addBuffer(Buffer.from('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),"_rels/.rels");
  zip.addBuffer(Buffer.from(`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${" ".repeat(relleno)}<w:p><w:r><w:t>Resumen</w:t></w:r></w:p></w:body></w:document>`),"word/document.xml",{compress:false});
  zip.end();
  return [
    new File([await pdf.save()],"trabajo.pdf",{type:"application/pdf"}),
    new File([await buffer(zip.outputStream)],"trabajo.docx",{type:mime}),
  ];
}

export function formulario(archivo, clave = crypto.randomUUID()) {
  const form = new FormData();
  form.set("titulo","Recuperación de cobre");
  form.append("autor","Ana");
  form.append("autor","Bruno");
  form.set("area",areas[0]);
  form.set("claveEnvio",clave);
  form.set("documento",archivo);
  return form;
}
