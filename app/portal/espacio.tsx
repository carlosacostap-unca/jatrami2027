import { useState, type FormEvent } from "react";
import { BookOpenCheck, FileText, UserRound, UsersRound } from "lucide-react";
import { etiquetas, type Cuenta } from "../roles";
import { Trabajos } from "./trabajos";
import { Administracion } from "./administracion";

type PerfilProps = { nombre: string; alGuardar: (nombre: string) => void };

export function Espacio({ cuenta, alGuardar }: {
  cuenta: Pick<Cuenta, "id" | "roles" | "nombre">;
  alGuardar: PerfilProps["alGuardar"];
}) {
  const opciones = [
    { nombre: "Resúmenes", rol: "investigador", Icono: FileText, contenido: <Trabajos /> },
    { nombre: "Evaluación", rol: "evaluador", Icono: BookOpenCheck, contenido: <section className="panel">
      <h2>Evaluación</h2><p>La evaluación de resúmenes todavía no está habilitada.</p>
    </section> },
    { nombre: "Administración", rol: "administrador", Icono: UsersRound, contenido: <Administracion actor={cuenta.id} /> },
    { nombre: "Mi perfil", rol: null, Icono: UserRound, contenido: <Ficha nombre={cuenta.nombre} alGuardar={alGuardar} /> },
  ].filter(opcion => !opcion.rol || cuenta.roles.some(r => r === opcion.rol));
  const [activo, elegir] = useState(0);
  if (!cuenta.roles.length) return <p className="panel">Tu cuenta todavía no tiene permisos asignados.</p>;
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

function Ficha({ nombre, alGuardar }: PerfilProps) {
  const [error, informar] = useState("");
  const [guardado, confirmar] = useState(false);
  const [ocupado, esperar] = useState(false);
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const campo = e.currentTarget.elements.namedItem("nombre") as HTMLInputElement;
    const nuevo = campo.value.trim();
    if (!nuevo) return informar("Ingresá tu nombre completo.");
    esperar(true);
    confirmar(false);
    informar("");
    try {
      const r = await fetch("/api/perfil", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: nuevo }),
      });
      if ([401,403].includes(r.status)) return location.replace("/portal");
      const datos = await r.json();
      if (!r.ok) return informar(datos.error);
      campo.value = datos.nombre;
      alGuardar(datos.nombre);
      confirmar(true);
    } catch { informar("No pudimos guardar los cambios. Volvé a intentarlo."); }
    finally { esperar(false); }
  }
  return <form className="panel" onSubmit={guardar} onChange={() => { confirmar(false); informar(""); }}>
    <h2>Mi perfil</h2>
    <fieldset className="campos" disabled={ocupado}>
      <label>Nombre completo<input name="nombre" autoComplete="name" required maxLength={180} defaultValue={nombre} /></label>
      <button className="btn primary">{ocupado ? "Guardando…" : "Guardar perfil"}</button>
    </fieldset>
    {error && <p role="alert">{error}</p>}
    {guardado && <p className="recibido" role="status">Perfil guardado.</p>}
  </form>;
}
