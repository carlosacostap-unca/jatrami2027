"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowDown, ArrowUp, ArrowLeft, CheckCircle2, Download, FileText,
  Plus, Trash2, Upload,
} from "lucide-react";
import { areas, fechaLarga, presentacion } from "../jornadas";
import { Plantilla } from "../plantilla";
import { limite, zona, type convocatoria } from "../convocatoria";
import { useConvocatoria } from "../use-convocatoria";

type Trabajo = {
  id: string;
  titulo: string;
  autores: string[];
  area: string;
  formato: string;
  created: string;
};
type Datos = { trabajos: Trabajo[]; convocatoria: ReturnType<typeof convocatoria> };

const fecha = new Intl.DateTimeFormat("es-AR", {
  timeZone: zona, dateStyle: "long", timeStyle: "short",
});

function recibido(t: Trabajo) {
  return fecha.format(new Date(t.created.replace(" ", "T")));
}

function Autores() {
  const [filas, actualizar] = useState([0]);
  const contador = useRef(1);
  function mover(indice: number, paso: number) {
    const orden = [...filas];
    orden.splice(indice + paso, 0, ...orden.splice(indice, 1));
    actualizar(orden);
  }
  return <fieldset className="firmas">
    <legend>Autores en orden de firma</legend>
    {filas.map((clave, i) => <div key={clave}>
      <input name="autor" required aria-label={`Autor ${i + 1}`} placeholder="Nombre completo" />
      <button type="button" disabled={!i} aria-label={`Subir autor ${i + 1}`} onClick={() => mover(i, -1)}>
        <ArrowUp size={18} />
      </button>
      <button type="button" disabled={i === filas.length - 1} aria-label={`Bajar autor ${i + 1}`} onClick={() => mover(i, 1)}>
        <ArrowDown size={18} />
      </button>
      <button type="button" disabled={filas.length === 1} aria-label={`Eliminar autor ${i + 1}`}
        onClick={() => actualizar(filas.filter(id => id !== clave))}>
        <Trash2 size={17} />
      </button>
    </div>)}
    <button type="button" className="text-link" onClick={() => actualizar([...filas, contador.current++])}>
      <Plus size={17} /> Agregar autor
    </button>
  </fieldset>;
}

function GuiaResumen() {
  return <div className="guia-resumen">
    <p>{presentacion.plantilla}</p>
    <Plantilla />
  </div>;
}

function Formulario({ volver, confirmar, plazo }: {
  volver: () => void;
  confirmar: (t: Trabajo) => void;
  plazo: Datos["convocatoria"];
}) {
  const abierta = plazo.estado === "abierta";
  const intento = useRef("");
  const [ocupado, esperar] = useState(false);
  const [error, informar] = useState("");
  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!abierta) return;
    const datos = new FormData(event.currentTarget);
    const archivo = datos.get("documento");
    if (!(archivo instanceof File) || !archivo.size || archivo.size > limite || !/\.(pdf|docx)$/i.test(archivo.name))
      return informar("Seleccioná un PDF o DOCX con contenido de hasta 10 MiB.");
    if (!String(datos.get("titulo")).trim() || datos.getAll("autor").some(a => !String(a).trim()))
      return informar("Completá el título y todos los nombres de los autores.");
    intento.current ||= crypto.randomUUID();
    datos.set("claveEnvio", intento.current);
    informar("");
    esperar(true);
    try {
      const r = await fetch("/api/resumenes", { method:"POST", body:datos });
      if (r.status === 401 || r.status === 403 && r.headers.get("X-Portal-Permisos")) return location.replace("/portal");
      if (r.status >= 500) throw Error();
      const resultado = await r.json();
      if (!r.ok) return informar(resultado.error);
      confirmar(resultado);
    } catch {
      informar("No pudimos confirmar la recepción. Reintentá sin cambiar los datos o verificá Mis resúmenes.");
    } finally { esperar(false); }
  }

  return <form className="panel" onSubmit={enviar} onChange={() => informar("")}>
    <button className="text-link volver" type="button" onClick={volver} disabled={ocupado}>
      <ArrowLeft size={18} /> Mis resúmenes
    </button>
    <h2>Nuevo resumen</h2>
    {!abierta && <p role="alert">{plazo.mensaje}</p>}
    <GuiaResumen />
    <fieldset className="campos" disabled={ocupado}>
      <label>Título del trabajo<input required name="titulo" maxLength={500} /></label>
      <Autores />
      <label>Área temática
        <select name="area" required defaultValue="">
          <option value="" disabled>Elegí un área</option>
          {areas.map(area => <option key={area}>{area}</option>)}
        </select>
      </label>
      <label>Documento del resumen
        <input name="documento" type="file" required accept=".pdf,.docx" aria-describedby="nombre-archivo formatos" />
      </label>
      <small id="nombre-archivo">Nombrá el archivo con el área temática y el apellido del primer autor. Por ejemplo, «Hidrometalurgia y pirometalurgia. Gómez.docx». Si enviás varios trabajos en la misma área, numeralos (Gómez-1, Gómez-2).</small>
      <small id="formatos">Un archivo PDF o DOCX de hasta 10 MiB. Una vez enviado, no podrás modificarlo ni eliminarlo.</small>
      {error && <p role="alert">{error}</p>}
      <button className="btn primary" disabled={!abierta}><Upload size={19} />{ocupado ? "Enviando…" : "Enviar resumen"}</button>
    </fieldset>
  </form>;
}

function Comprobante({ trabajo, volver }: { trabajo: Trabajo; volver: () => void }) {
  return <article className="panel comprobante">
    <button type="button" className="text-link volver" onClick={volver}><ArrowLeft /> Mis resúmenes</button>
    <h2>Comprobante de recepción</h2>
    <p className="recibido"><CheckCircle2 size={20} /> Recibido</p>
    <h3>{trabajo.titulo}</h3>
    <dl>
      <dt>Identificador</dt><dd>{trabajo.id}</dd>
      <dt>Fecha y hora</dt><dd>{recibido(trabajo)} (Catamarca)</dd>
      <dt>Autores</dt><dd>{trabajo.autores.join(", ")}</dd>
      <dt>Área temática</dt><dd>{trabajo.area}</dd>
    </dl>
    <p>La evaluación científica está pendiente. Este comprobante acredita la recepción del resumen.</p>
    <a className="btn primary" href={`/api/resumenes/${trabajo.id}`} download>
      <Download size={19} /> Descargar {trabajo.formato}
    </a>
  </article>;
}

export function Trabajos() {
  const [datos, guardar] = useState<Datos>();
  const [error, fallar] = useState(false);
  const [vista, mostrar] = useState<"lista" | "nuevo" | Trabajo>("lista");
  const [revision, consultar] = useState(0);
  const plazo = useConvocatoria(datos?.convocatoria);

  useEffect(() => {
    const control = new AbortController();
    async function cargar() {
      try {
        const r = await fetch("/api/resumenes", { cache:"no-store", signal:control.signal });
        if (r.status === 401 || r.status === 403 && r.headers.get("X-Portal-Permisos")) return location.replace("/portal");
        if (!r.ok) throw Error();
        const resultado: Datos = await r.json();
        if (!control.signal.aborted) {
          guardar(resultado);
          fallar(false);
        }
      } catch {
        if (!control.signal.aborted) fallar(true);
      }
    }
    void cargar();
    return () => control.abort();
  }, [revision]);

  function volver() {
    mostrar("lista");
    consultar(n => n + 1);
  }
  if (error) return <div className="panel">
    <p role="alert">No pudimos consultar tus resúmenes.</p>
    <button className="btn primary" onClick={volver}>Reintentar</button>
  </div>;
  if (!datos || !plazo) return <p role="status">Consultando entregas…</p>;
  if (vista === "nuevo") return <Formulario volver={volver} confirmar={mostrar} plazo={plazo} />;
  if (vista !== "lista") return <Comprobante trabajo={vista} volver={volver} />;
  const { trabajos } = datos;
  return <section className="panel">
    <div className="encabezado">
      <h2>Mis resúmenes</h2>
      {plazo.estado === "abierta" &&
        <button className="btn primary" onClick={() => mostrar("nuevo")}><Plus size={19} /> Nuevo resumen</button>}
    </div>
    <p role="status">{plazo.mensaje} Del {fechaLarga(plazo.primero)} al {fechaLarga(plazo.ultimo)} inclusive, en hora de Catamarca.</p>
    <GuiaResumen />
    {!trabajos.length && <div className="vacio"><FileText /> Todavía no presentaste resúmenes.</div>}
    {trabajos.map(t => <article className="trabajo" key={t.id}>
      <div>
        <p className="recibido"><CheckCircle2 size={16} /> Recibido</p>
        <h3>{t.titulo}</h3>
        <small>{recibido(t)} · {t.formato}</small>
      </div>
      <button className="text-link" onClick={() => mostrar(t)}>Ver comprobante</button>
    </article>)}
  </section>;
}
