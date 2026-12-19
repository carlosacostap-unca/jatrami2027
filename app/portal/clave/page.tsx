import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MarcaEncabezado } from "../../marca";
import { Clave } from "./clave";
import "../portal.css";

export const metadata = { title: "Elegir contraseña | JATRAMI 2027", robots: { index: false } };

export default function ElegirClave() {
  return <div className="portal">
    <header>
      <div className="wrap bar">
        <MarcaEncabezado />
        <Link className="text-link" href="/"><ArrowLeft /> Inicio</Link>
      </div>
    </header>
    <main className="wrap">
      <p className="label">JATRAMI 2027</p>
      <h1>Elegir contraseña</h1>
      <Clave />
    </main>
  </div>;
}
