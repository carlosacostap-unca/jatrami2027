import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { areas, cientifico, encuentro, fechaLarga, fechasDe, objetivos, organizador, presentacion } from "../jornadas";
import { Suspense } from "react";
import { connection } from "next/server";
import { convocatoria } from "../convocatoria";
import { Estado } from "../estado";
import { Imprimir } from "./imprimir";

export const metadata = { title: "Primera circular | JATRAMI 2027" };

async function Fechas() {
  await connection();
  return <ul>{fechasDe(convocatoria()).map(({inicio, titulo}) => (
    <li key={inicio}><strong>{fechaLarga(inicio)}</strong> — {titulo}</li>
  ))}</ul>;
}

export default function Circular() {
  return (
    <main className="circular">
      <nav aria-label="Acciones de la circular">
        <Link href="/" className="text-link"><ArrowLeft /> Volver al inicio</Link>
        <Imprimir />
      </nav>
      <article>
        <p className="label">JATRAMI 2027 · Diciembre de 2026</p>
        <h1>Primera circular</h1>
        <p>Versión web resumida</p>
        <h2>XVIII {encuentro.titulo}</h2>
        <p>El Comité Organizador invita a la comunidad científica, académica y profesional a participar de las XVIII Jornadas Argentinas de Tratamiento de Minerales (XVIII JATRAMI), que se llevarán a cabo en la ciudad de {encuentro.lugar} los días <strong>13, 14 y 15 de octubre de 2027</strong>.</p>
        <p>La historia minera de Catamarca y el crecimiento de la minería del litio y el cobre en la región hacen de la provincia un lugar de especial interés para el intercambio científico, tecnológico y profesional.</p>
        <p>Las jornadas reunirán a la comunidad académica y al sector productivo para analizar cómo mejorar la eficiencia de los procesos, aprovechar los recursos naturales de manera responsable y formar profesionales que respondan a los desafíos del Noroeste Argentino.</p>
        <p>El Departamento de Ingeniería de Minas y la Facultad de Tecnología y Ciencias Aplicadas de la Universidad Nacional de Catamarca (UNCA) serán los anfitriones del encuentro.</p>
        <h2>Objetivos de las jornadas</h2>
        <ul>{objetivos.map((objetivo) => <li key={objetivo}>{objetivo}</li>)}</ul>
        <h2>Áreas temáticas</h2>
        <ol>{areas.map((area) => <li key={area}>{area}</li>)}</ol>
        <h2>Fechas importantes</h2>
        <Suspense fallback={null}><Fechas /></Suspense>
        <h2>Recepción de resúmenes</h2>
        <p>{presentacion.canal} {presentacion.requisitos}</p>
        <Suspense fallback={null}><Estado circular /></Suspense>
        <h2>Consultas</h2>
        <p>Comité Científico · <a href={`mailto:${cientifico}`}>{cientifico}</a><br />
          Comité Organizador · <a href={`mailto:${organizador}`}>{organizador}</a></p>
        <p><strong>Comité Organizador de las XVIII JATRAMI</strong></p>
      </article>
    </main>
  );
}
