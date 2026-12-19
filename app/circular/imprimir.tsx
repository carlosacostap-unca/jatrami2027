"use client";

import { Printer } from "lucide-react";

export function Imprimir() {
  return (
    <button className="text-link" type="button" onClick={() => window.print()}>
      <Printer size={18} /> Imprimir versión web
    </button>
  );
}
