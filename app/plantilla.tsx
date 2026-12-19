import { Download } from "lucide-react";

export function Plantilla() {
  return <a className="text-link plantilla" href="/plantilla-resumen-jatrami-2027.docx" download>
    <Download size={19} aria-hidden />
    Descargar plantilla (DOCX)
  </a>;
}
