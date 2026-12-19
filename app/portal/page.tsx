import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MarcaEncabezado } from "../marca";
import { Portal } from "./portal";
import "./portal.css";

export const metadata = { title: "Portal de investigadores | JATRAMI 2027", robots: { index: false } };

export default function Investigadores() {
  return (
    <div className="portal">
      <header>
        <div className="wrap bar">
          <MarcaEncabezado />
          <Link className="text-link" href="/"><ArrowLeft /> Inicio</Link>
        </div>
      </header>
      <main className="wrap">
        <p className="label">JATRAMI 2027</p>
        <h1>Portal de investigadores</h1>
        <Portal />
      </main>
    </div>
  );
}
