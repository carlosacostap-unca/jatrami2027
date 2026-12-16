import Link from "next/link";
import { connection } from "next/server";
import { convocatoria } from "./convocatoria";
import { fechaLarga } from "./jornadas";

export async function Estado({ circular = false }) {
  await connection();
  const { estado, mensaje, primero, ultimo } = convocatoria();
  return <>
    {!circular && <p>Del {fechaLarga(primero)} al {fechaLarga(ultimo)} inclusive, en hora de Catamarca.</p>}
    <p><strong>{mensaje}</strong> Máximo 10 MiB por archivo.</p>
    <p className="portal-link"><Link href="/portal" className={circular ? "" : "btn primary"}>
      {estado === "abierta" ? "Ingresar para presentar un resumen" : "Portal de investigadores"}
    </Link></p>
  </>;
}
