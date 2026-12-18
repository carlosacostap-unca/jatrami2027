import { useEffect, useState, type FormEvent } from "react";
import { BookOpenCheck, FileText, UserRound, UsersRound } from "lucide-react";
import { etiquetas, type Cuenta, type Perfil } from "../roles";
import { Trabajos } from "./trabajos";
import { Administracion } from "./administracion";

export function Espacio({ cuenta }: { cuenta: Pick<Cuenta, "id" | "roles"> }) {
  const opciones = [
    { nombre: "Resúmenes", rol: "investigador", Icono: FileText, contenido: <Trabajos /> },
    { nombre: "Mi perfil", rol: "investigador", Icono: UserRound, contenido: <Ficha /> },
    { nombre: "Evaluación", rol: "evaluador", Icono: BookOpenCheck, contenido: <section className="panel">
      <h2>Evaluación</h2><p>La evaluación de resúmenes todavía no está habilitada.</p>
    </section> },
    { nombre: "Administración", rol: "administrador", Icono: UsersRound, contenido: <Administracion actor={cuenta.id} /> },
  ].filter(opcion => cuenta.roles.some(r => r === opcion.rol));
  const [activo, elegir] = useState(0);
  if (!opciones.length) return <p className="panel">Tu cuenta todavía no tiene permisos asignados.</p>;
  return <>
    <p className="permisos">{cuenta.roles.map(r => <span key={r}>{etiquetas[r]}</span>)}</p>
    <nav aria-label="Secciones del portal" className="secciones">
      {opciones.map(({ nombre, Icono }, i) =>
        <button key={nombre} aria-current={activo === i ? "page" : undefined} aria-disabled={activo === i} onClick={() => elegir(i)}>
          <Icono size={17} aria-hidden /> {nombre}
        </button>)}
    </nav>
    {opciones[activo].contenido}
  </>;
}

function Ficha() {
  const [perfil, cargar] = useState<Perfil>();
  const [error, informar] = useState("");
  const [guardado, confirmar] = useState(false);
  const [ocupado, esperar] = useState(false);
  useEffect(() => {
    const control = new AbortController();
    fetch("/api/perfil", { cache: "no-store", signal: control.signal }).then(async r => {
      if ([401,403].includes(r.status)) return location.replace("/portal");
      if (!r.ok) throw Error();
      cargar(await r.json());
    }).catch(() => { if (!control.signal.aborted) informar("No pudimos cargar tu perfil. Volvé a intentarlo."); });
    return () => control.abort();
  }, []);
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    esperar(true);
    confirmar(false);
    informar("");
    try {
      const r = await fetch("/api/perfil", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form)),
      });
      if ([401,403].includes(r.status)) return location.replace("/portal");
      const datos = await r.json();
      if (!r.ok) return informar(datos.error);
      cargar(datos);
      confirmar(true);
    } catch { informar("No pudimos guardar los cambios. Volvé a intentarlo."); }
    finally { esperar(false); }
  }
  return <form className="panel" onSubmit={guardar} onChange={() => confirmar(false)}>
    <h2>Mi perfil académico</h2>
    <p>Todos los campos son opcionales. Podés presentar resúmenes sin completarlos.</p>
    {perfil && <fieldset className="campos" disabled={ocupado} key={JSON.stringify(perfil)}>
      <label>Institución<input name="institucion" maxLength={200} defaultValue={perfil.institucion} /></label>
      <label>País<input name="pais" maxLength={100} defaultValue={perfil.pais} /></label>
      <label>ORCID<input name="orcid" maxLength={19} defaultValue={perfil.orcid} placeholder="0000-0000-0000-000X" /></label>
      <button className="btn primary">Guardar perfil</button>
    </fieldset>}
    {error && <p role="alert">{error}</p>}
    {guardado && <p className="recibido" role="status">Perfil guardado.</p>}
  </form>;
}
