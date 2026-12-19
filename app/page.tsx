import {
  ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, CalendarDays, CalendarPlus,
  FileCheck2, FileText, Mail, MapPin, Send,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { areas, cientifico, encuentro, fechaLarga, fechasDe, objetivos, organizador, presentacion } from "./jornadas";
import { Suspense } from "react";
import { connection } from "next/server";
import { convocatoria } from "./convocatoria";
import { Estado } from "./estado";
import { Marca } from "./marca";
import { Navegacion } from "./navegacion";

const iconos = [Send, FileText, Mail, FileCheck2];

function EscudoFacultad() {
  return (
    <Image
      className="faculty-logo"
      src="/ftyca-unca.jpeg"
      alt=""
      width={1087}
      height={1280}
      sizes="(max-width: 680px) 62px, 80px"
    />
  );
}

async function Cronograma() {
  await connection();
  const fechas = fechasDe(convocatoria());
  return (
    <section className="schedule wrap" id="fechas">
      <div className="section-top">
        <div>
          <p className="label">Cronograma</p>
          <h2>Fechas importantes</h2>
        </div>
        <a href="/jatrami-2027.ics" className="calendar-link" download>
          <CalendarPlus size={19} /> Agregar al calendario
        </a>
      </div>
      <ol className="timeline">
        {fechas.map(({ inicio, titulo }, i) => {
          const Icono = iconos[i];
          return (
            <li key={inicio}>
              <span className="marker"><Icono size={23} /></span>
              <time dateTime={inicio}>{fechaLarga(inicio)}</time>
              <p>{titulo}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <a href="#contenido" className="skip">Saltar al contenido</a>
      <div id="inicio">
        <Navegacion />
      </div>
      <main id="contenido">
        <section className="hero" aria-labelledby="titulo">
          <div className="landscape">
            <Image src="/ruta-60-catamarca.jpg" alt="" fill preload sizes="(max-width: 960px) 100vw, (max-width: 1300px) 850px, 65vw" />
          </div>
          <div className="wrap intro">
            <p className="label">XVIII Edición</p>
            <h1 id="titulo">JATRAMI <span>2027</span></h1>
            <p className="subtitle">Jornadas Argentinas de<br /> Tratamiento de Minerales</p>
            <div className="facts">
              <span><CalendarDays />13, 14 y 15 de octubre de 2027</span>
              <span><MapPin />Catamarca, Argentina</span>
            </div>
            <div className="actions">
              <a className="btn primary" href="#resumenes">Envío de resúmenes <ArrowRight /></a>
              <a className="btn secondary" href="#jornadas">Conocé las jornadas <ArrowDown /></a>
            </div>
          </div>
          <small className="photo-credit">Ruta 60, Catamarca · Foto de Stefan Sauzuk</small>
        </section>
        <Suspense fallback={null}><Cronograma /></Suspense>
        <section id="jornadas" className="about section">
          <div className="wrap split">
            <div className="ore">
              <Image src="/cobre.webp" alt="Ilustración de cristales de cobre sobre una matriz de roca" fill sizes="(max-width: 800px) 90vw, 45vw" />
            </div>
            <div>
              <p className="label">XVIII JATRAMI</p>
              <h2>Las jornadas</h2>
              <p>Del 13 al 15 de octubre de 2027, {encuentro.lugar} recibirá a investigadores, docentes, estudiantes y profesionales para compartir avances en el tratamiento de minerales.</p>
              <p className="hosts">
                <EscudoFacultad />
                El Departamento de Ingeniería de Minas y la Facultad de Tecnología y Ciencias Aplicadas de la Universidad Nacional de Catamarca (UNCA) serán los anfitriones de esta edición.
              </p>
            </div>
          </div>
          <div className="wrap objectives">
            <h3>Objetivos de las jornadas</h3>
            <ul>{objetivos.map((objetivo) => <li key={objetivo}>{objetivo}</li>)}</ul>
          </div>
        </section>
        <section id="areas" className="wrap section">
          <p className="label">Convocatoria</p>
          <h2>Áreas temáticas</h2>
          <ol className="topics">
            {areas.map((area) => <li key={area}>{area}</li>)}
          </ol>
        </section>
        <section id="resumenes" className="submissions section">
          <div className="wrap split">
            <div>
              <p className="label">Participación</p>
              <h2>Envío de resúmenes</h2>
              <p>{presentacion.canal}</p>
              <Suspense fallback={null}><Estado /></Suspense>
              <Link href="/circular" className="text-link">Leer la primera circular <ArrowRight /></Link>
            </div>
            <div>
              <h3>Cómo preparar tu envío</h3>
              <p>{presentacion.requisitos}</p>
              <a className="text-link" href="#areas">Ver las áreas temáticas <ArrowUp /></a>
            </div>
          </div>
        </section>
      </main>
      <footer id="contacto">
        <div className="wrap">
          <div className="contact">
            <div>
              <p className="label">Consultas académicas</p>
              <h2>Comité Científico</h2>
            </div>
            <a className="text-link" href={`mailto:${cientifico}`}>{cientifico} <ArrowUpRight /></a>
          </div>
          <div className="contact">
            <div>
              <p className="label">Consultas generales</p>
              <h2>Comité Organizador</h2>
            </div>
            <a className="text-link" href={`mailto:${organizador}`}>{organizador} <ArrowUpRight /></a>
          </div>
          <div className="bottom">
            <Marca />
            <p className="faculty">
              <EscudoFacultad />
              <span>
                <strong>Facultad de Tecnología y Ciencias Aplicadas</strong>
                Universidad Nacional de Catamarca
              </span>
            </p>
            <a href="#inicio">Volver arriba <ArrowUp size={17} /></a>
          </div>
        </div>
      </footer>
    </>
  );
}
