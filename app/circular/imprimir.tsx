"use client";

import { Printer } from "lucide-react";

export function Imprimir() {
  return (
    <button className="btn primary" type="button" onClick={() => window.print()}>
      <Printer size={18} /> Imprimir o guardar PDF
    </button>
  );
}
