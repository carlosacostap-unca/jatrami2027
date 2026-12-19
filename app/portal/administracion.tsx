import { useEffect, useState } from "react";
import { ArrowLeft, Mail, Search, Trash2, UserPlus } from "lucide-react";
import { etiquetas, roles, type Cuenta, type Rol } from "../roles";

const ruta = "/api/admin/usuarios";
const nombres = (lista: Rol[]) => lista.map(r => etiquetas[r]).join(", ") || "Sin roles";
type Pagina = { cuentas: Cuenta[]; paginas: number };
const correoSolicitado = "Se solicitó el envío del enlace para elegir la contraseña. Esperá dos minutos antes de reenviarlo.";

function SelectorRoles({ seleccion, elegir }: { seleccion: Rol[]; elegir: (lista: Rol[]) => void }) {
  return <fieldset className="campos seleccion">
    <legend>Seleccioná los roles que tendrá esta cuenta</legend>
    {roles.map(r => <label key={r}><input type="checkbox" checked={seleccion.includes(r)}
      onChange={e => elegir(e.target.checked ? [...seleccion,r] : seleccion.filter(v => v !== r))} />
      {etiquetas[r]}</label>)}
  </fieldset>;
}

function NuevoUsuario({ cancelar, creado }: {
  cancelar: () => void;
  creado: (email: string, invitacion: boolean | null) => void;
}) {
  const [seleccion, elegir] = useState<Rol[]>(["investigador"]);
  const [datos, revisar] = useState<{nombre: string; email: string; invitar: boolean}>();
  const [error, informar] = useState("");
  const [ocupado, esperar] = useState(false);

  async function confirmar() {
    if (!datos || ocupado) return;
    esperar(true); informar("");
    try {
      const r = await fetch(ruta, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...datos, roles: seleccion }),
      });
      if ([401,403].includes(r.status)) return location.replace("/portal");
      const salida = await r.json();
      if (!r.ok) { revisar(undefined); return informar(salida.error); }
      creado(datos.email, salida.invitacion);
    } catch { informar("No se pudo confirmar el alta. Buscá el correo en el directorio antes de reintentar."); }
    finally { esperar(false); }
  }
  return <form className="panel administracion" onSubmit={e => {
    e.preventDefault();
    if (datos) return;
    const form = new FormData(e.currentTarget);
    const nombre = String(form.get("nombre")).trim();
    if (!nombre || !seleccion.length) return informar("Completá el nombre y elegí al menos un rol.");
    informar("");
    revisar({ nombre, email: String(form.get("email")).trim().toLowerCase(), invitar: form.has("invitar") });
  }}>
    <h2>{datos ? "Revisar nuevo usuario" : "Nuevo usuario"}</h2>
    <div hidden={!!datos}>
      <div className="campos">
        <label>Nombre completo<input required name="nombre" autoComplete="off" maxLength={180} /></label>
        <label>Correo electrónico<input required name="email" autoComplete="off" type="email" maxLength={180} /></label>
        <SelectorRoles seleccion={seleccion} elegir={elegir} />
        <div className="seleccion">
          <label><input name="invitar" type="checkbox" defaultChecked /> Enviar invitación por correo</label>
        </div>
        <p>La persona podrá ingresar con Google usando este correo. La invitación también le permite elegir una contraseña.</p>
      </div>
    </div>
    {datos && <>
      <div><h3>{datos.nombre}</h3><p>{datos.email}</p></div>
      <p>Roles iniciales · <strong>{nombres(seleccion)}</strong></p>
      {seleccion.includes("administrador") && <p role="alert">Esta persona podrá crear usuarios y administrar los roles de otras cuentas.</p>}
      <p>{datos.invitar ? "Se solicitará una invitación por correo." : "Podrá ingresar con Google. Podés enviar la invitación más adelante."}</p>
    </>}
    {error && <p role="alert">{error}</p>}
    <div className="encabezado">
      <button className="text-link" type="button" disabled={ocupado} onClick={cancelar}>Cancelar</button>
      {datos ? <>
        <button className="text-link" type="button" disabled={ocupado} onClick={() => revisar(undefined)}>Volver a editar</button>
        <button type="button" className="btn primary" disabled={ocupado} onClick={confirmar}>
          {ocupado ? "Creando…" : "Crear usuario"}
        </button>
      </> : <button className="btn primary" type="submit" disabled={!seleccion.length}>Revisar alta</button>}
    </div>
  </form>;
}

function EliminarUsuario({ cuenta, volver }: {
  cuenta: Cuenta;
  volver: (eliminada: boolean) => void;
}) {
  const [cantidad, contar] = useState<number>();
  const [correo, escribir] = useState("");
  const [conTrabajos, confirmar] = useState(false);
  const [error, informar] = useState("");
  const [ocupado, esperar] = useState(false);
  const url = ruta + "/" + cuenta.id;

  useEffect(() => {
    const control = new AbortController();
    fetch(url, { cache: "no-store", signal: control.signal }).then(async r => {
      if ([401,403].includes(r.status)) return location.replace("/portal");
      const datos = await r.json();
      if (control.signal.aborted) return;
      if (!r.ok) return informar(datos.error);
      if (datos.version !== cuenta.version) return informar("Los roles cambiaron. Volvé a consultar la cuenta.");
      contar(datos.cantidad);
    }).catch(() => { if (!control.signal.aborted) informar("No se pudieron comprobar los resúmenes de la cuenta."); });
    return () => control.abort();
  }, [url, cuenta.version]);

  const listo = cantidad !== undefined && (!cantidad || conTrabajos) &&
    correo.trim().toLowerCase() === cuenta.email.toLowerCase() && !ocupado && !error;

  async function eliminar() {
    if (!listo) return;
    esperar(true);
    try {
      const r = await fetch(url, {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: correo.trim(), version: cuenta.version, cantidad, eliminarResumenes: conTrabajos }),
      });
      if ([401,403].includes(r.status)) return location.replace("/portal");
      if (!r.ok) return informar((await r.json()).error);
      volver(true);
    } catch { informar("No se pudo confirmar la eliminación. Revisá el directorio antes de reintentar."); }
    finally { esperar(false); }
  }

  return <section className="panel administracion baja">
    <h2>Eliminar usuario</h2>
    <div><h3>{cuenta.nombre}</h3><p>{cuenta.email}</p><small>{nombres(cuenta.roles)}</small></div>
    <p>Se eliminarán definitivamente la cuenta y su perfil de investigador, si existe.
      Se conservará el historial de roles por identificador.</p>
    {error ? <p role="alert">{error}</p> : cantidad === undefined ? <p role="status">Comprobando resúmenes…</p> : <>
      {cantidad > 0 ? <div className="seleccion advertencia">
        <strong>{cantidad === 1 ? "1 resumen presentado" : cantidad + " resúmenes presentados"}</strong>
        <label><input type="checkbox" checked={conTrabajos} disabled={ocupado}
          onChange={e => confirmar(e.target.checked)} />
          <span>Confirmo que también quiero eliminar los resúmenes y sus archivos.</span>
        </label>
      </div> : <p>Esta cuenta no tiene resúmenes presentados.</p>}
      <label>Escribí el correo de la cuenta para confirmar
        <input type="email" autoComplete="off" spellCheck={false} value={correo} maxLength={180}
          disabled={ocupado} onChange={e => escribir(e.target.value)} />
      </label>
    </>}
    <div className="encabezado">
      <button className="text-link" disabled={ocupado} onClick={() => volver(false)}>
        <ArrowLeft size={18} /> {error ? "Volver al directorio" : "Cancelar"}
      </button>
      <button className="btn peligro" disabled={!listo} onClick={eliminar}>
        <Trash2 size={18} /> {ocupado ? "Eliminando…" : "Eliminar definitivamente"}
      </button>
    </div>
  </section>;
}

export function Administracion({ actor }: { actor: string }) {
  const [consulta, buscar] = useState({ q: "", pagina: 1 });
  const [resultado, recibir] = useState<Pagina>();
  const [cuenta, editar] = useState<Cuenta>();
  const [alta, crear] = useState(false);
  const [destino, invitar] = useState<Cuenta>();
  const [baja, prepararBaja] = useState<Cuenta>();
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
  async function enviarInvitacion(c: Cuenta) {
    esperar(true); informar(""); avisar("");
    try {
      const r = await fetch(ruta + "/" + c.id + "/invitacion", { method: "POST" });
      if ([401,403].includes(r.status)) return location.replace("/portal");
      if (!r.ok) return informar((await r.json()).error);
      invitar(undefined);
      avisar(correoSolicitado);
    } catch { informar("No se pudo confirmar la solicitud de invitación."); }
    finally { esperar(false); }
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

  if (baja) return <EliminarUsuario cuenta={baja} volver={eliminada => {
    prepararBaja(undefined);
    const retroceder = eliminada && resultado?.cuentas.length === 1 && consulta.pagina > 1;
    consultar(consulta.q, retroceder ? consulta.pagina - 1 : consulta.pagina);
    if (eliminada) avisar("Cuenta eliminada correctamente (" + baja.email + ").");
  }} />;
  if (alta) return <NuevoUsuario cancelar={() => crear(false)} creado={(email, invitacion) => {
    crear(false);
    consultar(email, 1);
    avisar("Usuario creado. " + (invitacion ? correoSolicitado : "Puede ingresar con Google."));
    if (invitacion === false) informar("No se pudo solicitar el correo. Podés reenviar la invitación desde el directorio.");
  }} />;
  if (destino) return <section className="panel administracion">
    <h2>Enviar invitación</h2>
    <p>Se enviará un enlace a <strong>{destino.email}</strong> para que {destino.nombre} pueda elegir su contraseña.</p>
    <p>Si ya solicitaste un envío, esperá al menos dos minutos antes de volver a solicitarlo.</p>
    {error && <p role="alert">{error}</p>}
    <div className="encabezado">
      <button className="text-link" disabled={ocupado} onClick={() => { invitar(undefined); informar(""); }}>Cancelar</button>
      <button className="btn primary" disabled={ocupado} onClick={() => enviarInvitacion(destino)}>Confirmar envío</button>
    </div>
  </section>;
  const iguales = cuenta && roles.every(r => cuenta.roles.includes(r) === seleccion.includes(r));
  return <section className="panel administracion">
    <div className="encabezado">
      <h2>{cuenta ? "Editar roles" : "Administración"}</h2>
      {!cuenta && <button className="btn primary" onClick={() => { seleccionar(); crear(true); }}>
        <UserPlus size={18} /> Nuevo usuario
      </button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {aviso && <p role="status" className="recibido">{aviso}</p>}
    {cuenta ? <>
      <div><h3>{cuenta.nombre}</h3><small>{cuenta.email}</small></div>
      <p>Roles actuales · <strong>{nombres(cuenta.roles)}</strong></p>
      {revisando ? <>
        <p>Roles propuestos · <strong>{nombres(seleccion)}</strong></p>
        {actor === cuenta.id && !seleccion.includes("administrador") &&
          <p role="alert">Vas a perder el acceso a este panel al confirmar.</p>}
      </> : <SelectorRoles seleccion={seleccion} elegir={elegir} />}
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
        <div className="encabezado">
          {!c.verificada && <button className="text-link" onClick={() => { seleccionar(); invitar(c); }}>
            <Mail size={17} /> Enviar invitación
          </button>}
          <button className="text-link" onClick={() => seleccionar(c)}>Editar roles</button>
          {c.id !== actor && <button className="text-link peligro" onClick={() => prepararBaja(c)}>
            <Trash2 size={17} /> Eliminar usuario
          </button>}
        </div>
      </article>)}
      {resultado && resultado.paginas > 1 && <div className="encabezado">
        <button className="text-link" disabled={consulta.pagina === 1} onClick={() => consultar(consulta.q, consulta.pagina-1)}>Anterior</button>
        <small>Página {consulta.pagina} de {resultado.paginas}</small>
        <button className="text-link" disabled={consulta.pagina >= resultado.paginas} onClick={() => consultar(consulta.q, consulta.pagina+1)}>Siguiente</button>
      </div>}
    </>}
  </section>;
}
