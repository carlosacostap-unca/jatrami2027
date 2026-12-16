import {
  ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, CalendarDays, CalendarPlus,
  ChevronDown, FileCheck2, FileText, Mail, MapPin, Send,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { areas, cientifico, encuentro, fechaLarga, fechas, objetivos, organizador } from "./jornadas";
import { Marca } from "./marca";
import { Navegacion } from "./navegacion";

const iconos = [Send, FileText, Mail, FileCheck2];

function Cronograma() {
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
          <Image src="/cordillera.webp" alt="" fill preload unoptimized className="landscape" />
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
        </section>
        <Cronograma />
        <section id="jornadas" className="about section">
          <div className="wrap split">
            <div className="ore">
              <Image src="/cobre.webp" alt="Ilustración de cristales de cobre sobre una matriz de roca" fill sizes="(max-width: 800px) 90vw, 45vw" />
            </div>
            <div>
              <p className="label">XVIII JATRAMI</p>
              <h2>Las jornadas</h2>
              <p>Del 13 al 15 de octubre de 2027, {encuentro.lugar} recibirá a investigadores, docentes, estudiantes y profesionales para compartir avances en el tratamiento de minerales.</p>
              <p>El Departamento de Ingeniería de Minas y la Facultad de Tecnología y Ciencias Aplicadas de la Universidad Nacional de Catamarca (UNCA) serán los anfitriones de esta edición.</p>
              <details>
                <summary>Objetivos de las jornadas <ChevronDown /></summary>
                <ul>{objetivos.map((objetivo) => <li key={objetivo}>{objetivo}</li>)}</ul>
              </details>
            </div>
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
              <p>El período de presentación va del <strong>21 de diciembre de 2026</strong> al <strong>15 de marzo de 2027</strong>. Revisá tu resumen y envialo por correo al Comité Científico antes del cierre.</p>
              <Link href="/circular" className="text-link">Leer la primera circular <ArrowRight /></Link>
            </div>
            <div className="submission-address">
              <h3>Comité Científico</h3>
              <a href={`mailto:${cientifico}`}>{cientifico}</a>
              <a className="btn primary" href={`mailto:${cientifico}?subject=JATRAMI%202027%20-%20Resumen`}>
                <Mail size={19} /> Redactar correo
              </a>
            </div>
          </div>
        </section>
      </main>
      <footer id="contacto">
        <div className="wrap">
          <div className="contact">
            <div>
              <p className="label">Contacto</p>
              <h2>Comité Organizador</h2>
            </div>
            <a className="text-link" href={`mailto:${organizador}`}>{organizador} <ArrowUpRight /></a>
          </div>
          <div className="bottom">
            <Marca />
            <p>Universidad Nacional de Catamarca</p>
            <a href="#inicio">Volver arriba <ArrowUp size={17} /></a>
          </div>
        </div>
      </footer>
    </>
  );
}
