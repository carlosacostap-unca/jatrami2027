"use client";

import { FileText, Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MarcaEncabezado } from "./marca";

const enlaces = [
  ["inicio", "Inicio"],
  ["jornadas", "Las jornadas"],
  ["areas", "Áreas temáticas"],
  ["fechas", "Fechas"],
  ["contacto", "Contacto"],
];

export function Navegacion() {
  const [abierto, abrir] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) return;
    function cerrar(event: KeyboardEvent) {
      if (event.key === "Escape") {
        abrir(false);
        boton.current?.focus();
      }
    }
    document.addEventListener("keydown", cerrar);
    return () => document.removeEventListener("keydown", cerrar);
  }, [abierto]);

  return (
    <header className="header" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) abrir(false);
    }}>
      <div className="wrap bar">
        <MarcaEncabezado />
        <button
          ref={boton}
          className="menu"
          type="button"
          aria-expanded={abierto}
          aria-controls="navegacion"
          aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
          onClick={() => abrir(!abierto)}
        >
          {abierto ? <X /> : <Menu />}
        </button>
        <nav id="navegacion" aria-label="Principal" className={abierto ? "open" : ""}>
          {enlaces.map(([id, nombre]) => (
            <a href={`#${id}`} key={id} onClick={() => abrir(false)}>{nombre}</a>
          ))}
          <Link className="btn secondary" href="/circular">
            <FileText size={18} /> Primera circular
          </Link>
          <Link className="btn primary" href="/portal">Investigadores</Link>
        </nav>
      </div>
    </header>
  );
}
