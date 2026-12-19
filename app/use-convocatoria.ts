"use client";

import { useEffect, useState } from "react";
import type { convocatoria } from "./convocatoria";

type Plazo = ReturnType<typeof convocatoria>;

export function useConvocatoria(inicial?: Plazo) {
  const [actual, guardar] = useState<Plazo>();

  useEffect(() => {
    if (!inicial) return;
    let alarma: number;
    let consulta: AbortController | undefined;

    async function sincronizar() {
      window.clearTimeout(alarma);
      consulta?.abort();
      const control = new AbortController();
      consulta = control;
      const limite = window.setTimeout(() => control.abort(), 10000);
      try {
        const r = await fetch("/api/convocatoria", { cache: "no-store", signal: control.signal });
        if (!r.ok) throw Error();
        const plazo: Plazo = await r.json();
        if (consulta !== control) return;
        guardar(plazo);
        // Ambos instantes vienen del servidor. Acotar la espera evita desbordar
        // setTimeout cuando faltan varios meses para el cierre.
        if (plazo.proximoCambio !== null) {
          const espera = Math.min(plazo.proximoCambio - plazo.ahora, 86400000);
          alarma = window.setTimeout(sincronizar, espera);
        }
      } catch {
        if (consulta === control) alarma = window.setTimeout(sincronizar, 15000);
      } finally {
        window.clearTimeout(limite);
      }
    }

    function alVolver() {
      if (document.visibilityState === "visible") void sincronizar();
    }
    function alRestaurar(evento: PageTransitionEvent) {
      if (evento.persisted) void sincronizar();
    }

    void sincronizar();
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("pageshow", alRestaurar);
    window.addEventListener("online", sincronizar);
    return () => {
      window.clearTimeout(alarma);
      consulta?.abort();
      consulta = undefined;
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("pageshow", alRestaurar);
      window.removeEventListener("online", sincronizar);
    };
  }, [inicial]);

  return actual && inicial && actual.ahora >= inicial.ahora ? actual : inicial;
}
