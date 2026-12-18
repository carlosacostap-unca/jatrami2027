import { useEffect, useState } from "react";
import { ArrowLeft, Search } from "lucide-react";
import { etiquetas, roles, type Cuenta, type Rol } from "../roles";

const ruta = "/api/admin/usuarios";
const nombres = (lista: Rol[]) => lista.map(r => etiquetas[r]).join(", ") || "Sin roles";
type Pagina = { cuentas: Cuenta[]; paginas: number };

export function Administracion({ actor }: { actor: string }) {
  const [consulta, buscar] = useState({ q: "", pagina: 1 });
  const [resultado, recibir] = useState<Pagina>();
  const [cuenta, editar] = useState<Cuenta>();
  const [seleccion, elegir] = useState<Rol[]>([]);
  const [revisando, revisar] = useState(false);
  const [ocupado, esperar] = useState(false);
  const [error, informar] = useState("");
  const [aviso, avisar] = useState("");

  useEffect(() => {
    const control = new AbortController();
    const url = ruta + "?q=" + encodeURIComponent(consulta.q) + "&pagina=" + consulta.pagina;
    fetch(url, { cache: "no-store", signal: control.signal }).then(async r => {
      if ([401,403].includes(r.status)) return location.replace("/portal");
      if (!r.ok) throw Error();
      const pagina = await r.json();
      if (!control.signal.aborted) recibir(pagina);
    }).catch(() => { if (!control.signal.aborted) informar("No pudimos consultar las cuentas."); });
    return () => control.abort();
  }, [consulta]);

  function consultar(q: string, pagina: number) {
    informar(""); avisar(""); recibir(undefined); buscar({ q, pagina });
  }
  function seleccionar(c?: Cuenta) {
    editar(c); elegir(c?.roles ?? []); revisar(false); informar(""); avisar("");
  }
  async function guardar(c: Cuenta) {
    esperar(true); informar("");
    try {
      const r = await fetch(ruta + "/" + c.id + "/roles", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roles: seleccion, version: c.version }),
      });
      if ([401,403].includes(r.status)) return location.replace("/portal");
      const datos = await r.json();
      if (!r.ok && r.status !== 409) return informar(datos.error);
      seleccionar();
      consultar(consulta.q, consulta.pagina);
      if (!r.ok) return informar(datos.error);
      if (c.id === actor) return location.replace("/portal");
      avisar("Roles actualizados para " + c.nombre + ".");
    } catch { informar("No se pudo confirmar el cambio. Revisá la cuenta antes de reintentar."); }
    finally { esperar(false); }
  }

  const iguales = cuenta && roles.every(r => cuenta.roles.includes(r) === seleccion.includes(r));
  return <section className="panel administracion">
    <h2>{cuenta ? "Editar roles" : "Administración"}</h2>
    {error && <p role="alert">{error}</p>}
    {aviso && <p role="status" className="recibido">{aviso}</p>}
    {cuenta ? <>
      <div><h3>{cuenta.nombre}</h3><small>{cuenta.email}</small></div>
      <p>Roles actuales · <strong>{nombres(cuenta.roles)}</strong></p>
      {revisando ? <>
        <p>Roles propuestos · <strong>{nombres(seleccion)}</strong></p>
        {actor === cuenta.id && !seleccion.includes("administrador") &&
          <p role="alert">Vas a perder el acceso a este panel al confirmar.</p>}
      </> : <fieldset className="campos seleccion">
        <legend>Seleccioná los roles que tendrá esta cuenta</legend>
        {roles.map(r => <label key={r}><input type="checkbox" checked={seleccion.includes(r)}
          onChange={e => elegir(e.target.checked ? [...seleccion,r] : seleccion.filter(v => v !== r))} />
          {etiquetas[r]}</label>)}
      </fieldset>}
      <div className="encabezado">
        <button className="text-link" disabled={ocupado} onClick={() => seleccionar()}><ArrowLeft /> Cancelar</button>
        {revisando
          ? <button className="btn primary" disabled={ocupado} onClick={() => guardar(cuenta)}>Confirmar cambios</button>
          : <button className="btn primary" disabled={iguales} onClick={() => revisar(true)}>Revisar cambios</button>}
      </div>
    </> : <>
      <form className="busqueda" onSubmit={e => {
        e.preventDefault();
        consultar(String(new FormData(e.currentTarget).get("q") ?? "").trim(), 1);
      }}>
        <input name="q" type="search" placeholder="Nombre o correo" aria-label="Nombre o correo" maxLength={180} defaultValue={consulta.q} />
        <button className="btn primary"><Search size={18} /> Buscar</button>
      </form>
      {!resultado && !error && <p role="status">Buscando cuentas…</p>}
      {resultado?.cuentas.length === 0 && <p>No encontramos cuentas para esa búsqueda.</p>}
      {resultado?.cuentas.map(c => <article className="trabajo" key={c.id}>
        <div><h3>{c.nombre}</h3><small>{c.email}</small><p>{nombres(c.roles)}</p></div>
        <button className="text-link" onClick={() => seleccionar(c)}>Editar roles</button>
      </article>)}
      {resultado && resultado.paginas > 1 && <div className="encabezado">
        <button className="text-link" disabled={consulta.pagina === 1} onClick={() => consultar(consulta.q, consulta.pagina-1)}>Anterior</button>
        <small>Página {consulta.pagina} de {resultado.paginas}</small>
        <button className="text-link" disabled={consulta.pagina >= resultado.paginas} onClick={() => consultar(consulta.q, consulta.pagina+1)}>Siguiente</button>
      </div>}
    </>}
  </section>;
}
