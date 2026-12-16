"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, LogOut } from "lucide-react";
import { Trabajos } from "./trabajos";

export function Portal() {
  const [nombre, identificar] = useState("");
  const [modo, cambiar] = useState<"cargando" | "ingreso" | "registro" | "privado" | "error">("cargando");
  const [mensaje, avisar] = useState("");
  const [ocupado, esperar] = useState(false);

  useEffect(() => {
    const control = new AbortController();
    let vencimiento: ReturnType<typeof setTimeout>;
    fetch("/api/sesion", { signal: control.signal, cache: "no-store" })
      .then(async r => {
        if (r.status === 401) return cambiar("ingreso");
        if (!r.ok) throw Error();
        const datos = await r.json();
        identificar(datos.nombre);
        vencimiento = setTimeout(() => location.reload(), datos.restante);
        cambiar("privado");
      })
      .catch(() => { if (!control.signal.aborted) cambiar("error"); });

    const ocultar = () => { document.body.hidden = true; };
    const restaurar = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    const salir = (e: StorageEvent) => { if (e.key === "jatrami-acceso") location.reload(); };
    window.addEventListener("pagehide", ocultar);
    window.addEventListener("pageshow", restaurar);
    window.addEventListener("storage", salir);
    return () => {
      control.abort();
      clearTimeout(vencimiento);
      window.removeEventListener("pagehide", ocultar);
      window.removeEventListener("pageshow", restaurar);
      window.removeEventListener("storage", salir);
    };
  }, []);

  const registro = modo === "registro";
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const salida = modo === "privado";
    esperar(true);
    avisar("");
    try {
      const r = await fetch(registro ? "/api/registro" : "/api/sesion", {
        method: salida ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: salida ? undefined : JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (!r.ok) return avisar((await r.json()).error);
      if (registro) {
        cambiar("ingreso");
        avisar("Cuenta creada. Ingresá con tu correo y contraseña.");
      } else {
        try {
          localStorage.setItem("jatrami-acceso", String(Date.now()));
        } finally {
          location.replace("/portal");
        }
      }
    } catch {
      avisar("No pudimos conectar con el servicio. Volvé a intentarlo.");
    } finally { esperar(false); }
  }

  if (modo === "cargando") return <p role="status">Comprobando sesión…</p>;
  if (modo === "error") return <div className="panel">
    <p role="alert">El servicio no está disponible en este momento.</p>
    <button className="btn primary" onClick={() => location.reload()}>Reintentar</button>
  </div>;
  if (modo === "privado") return <>
    <form className="usuario" onSubmit={enviar}>
      <strong>{nombre}</strong>
      <button className="text-link" disabled={ocupado}><LogOut size={18} /> Cerrar sesión</button>
    </form>
    {mensaje && <p role="alert">{mensaje}</p>}
    <Trabajos />
  </>;

  return <form className="panel acceso" key={modo} onSubmit={enviar}>
    <h2>{registro ? "Crear cuenta" : "Iniciar sesión"}</h2>
    {registro && <label>Nombre completo<input name="nombre" autoComplete="name" required maxLength={180} /></label>}
    <label>Correo electrónico<input name="email" type="email" autoComplete="username" required /></label>
    <label>Contraseña<input name="password" type="password" autoComplete={registro ? "new-password" : "current-password"} required minLength={registro ? 8 : 1} /></label>
    {registro && <>
      <small>Usá al menos 8 caracteres.</small>
      <label>Confirmar contraseña<input name="passwordConfirm" type="password" autoComplete="new-password" required /></label>
    </>}
    {mensaje && <p role="alert">{mensaje}</p>}
    <button className="btn primary" disabled={ocupado}>{registro ? "Registrarme" : "Ingresar"} <ArrowRight size={18} /></button>
    <button className="text-link" type="button" disabled={ocupado} onClick={() => {
      cambiar(registro ? "ingreso" : "registro");
      avisar("");
    }}>{registro ? "Ya tengo cuenta · Ingresar" : "Crear una cuenta"}</button>
  </form>;
}
