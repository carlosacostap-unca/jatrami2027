"use client";

import Link from "next/link";
import type { convocatoria } from "./convocatoria";
import { fechaLarga } from "./jornadas";
import { useConvocatoria } from "./use-convocatoria";

export function AvisoConvocatoria({ inicial, circular }: {
  inicial: ReturnType<typeof convocatoria>;
  circular: boolean;
}) {
  const { estado, mensaje, primero, ultimo } = useConvocatoria(inicial) ?? inicial;
  return <>
    {!circular && <p>Del {fechaLarga(primero)} al {fechaLarga(ultimo)} inclusive, en hora de Catamarca.</p>}
    <p role="status"><strong>{mensaje}</strong> Máximo 10 MiB por archivo.</p>
    <p className="portal-link"><Link href="/portal" className={circular ? "" : "btn primary"}>
      {estado === "abierta" ? "Ingresar para presentar un resumen" : "Portal de investigadores"}
    </Link></p>
  </>;
}
