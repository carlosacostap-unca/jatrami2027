"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, LogOut } from "lucide-react";
import { Espacio } from "./espacio";
import type { Cuenta } from "../roles";
import { accederConGoogle, ErrorGoogle } from "./google";

function actualizarSesion() {
  try {
    localStorage.setItem("jatrami-acceso", String(Date.now()));
  } finally {
    location.replace("/portal");
  }
}

export function Portal() {
  const [cuenta, identificar] = useState<Pick<Cuenta, "nombre" | "id" | "roles">>();
  const [modo, cambiar] = useState<"cargando" | "ingreso" | "registro" | "privado" | "error">("cargando");
  const [mensaje, avisar] = useState("");
  const [enviando, esperar] = useState(false);
  const [intentoGoogle, iniciarGoogle] = useState<AbortController | null>(null);
  const ocupado = enviando || !!intentoGoogle;

  useEffect(() => {
    if (!intentoGoogle) return;
    const cancelar = () => intentoGoogle.abort();
    window.addEventListener("pagehide", cancelar);
    return () => {
      window.removeEventListener("pagehide", cancelar);
      cancelar();
    };
  }, [intentoGoogle]);

  useEffect(() => {
    const control = new AbortController();
    let vencimiento: ReturnType<typeof setTimeout>;
    let titular = "";
    fetch("/api/sesion", { signal: control.signal, cache: "no-store" })
      .then(async r => {
        if (r.status === 401) return cambiar("ingreso");
        if (!r.ok) throw Error();
        const datos = await r.json();
        titular = datos.id;
        identificar(datos);
        vencimiento = setTimeout(() => location.reload(), datos.restante);
        cambiar("privado");
      })
      .catch(() => { if (!control.signal.aborted) cambiar("error"); });

    const refrescar = () => {
      if (!vencimiento) return;
      fetch("/api/sesion", { signal: control.signal, cache: "no-store" })
        .then(async r => {
          if (!r.ok) return location.replace("/portal");
          const estado = await r.json();
          if (estado.id !== titular) return location.replace("/portal");
          identificar(estado);
        })
        .catch(() => { if (!control.signal.aborted) cambiar("error"); });
    };
    window.addEventListener("focus", refrescar);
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
      window.removeEventListener("focus", refrescar);
      window.removeEventListener("pagehide", ocultar);
      window.removeEventListener("pageshow", restaurar);
      window.removeEventListener("storage", salir);
    };
  }, []);

  const registro = modo === "registro";
  async function google() {
    if (intentoGoogle) return intentoGoogle.abort();
    const control = new AbortController();
    iniciarGoogle(control);
    avisar("");
    const limite = setTimeout(() => control.abort("tiempo"), 300000);
    try {
      await accederConGoogle(control.signal);
      actualizarSesion();
    } catch (e) {
      if (control.signal.aborted) {
        avisar(control.signal.reason === "tiempo" ? "El acceso con Google venció. Volvé a intentarlo." : "");
      } else {
        avisar(e instanceof ErrorGoogle ? e.message :
          "No se completó el acceso con Google. Volvé a intentarlo o usá tu correo y contraseña.");
      }
    } finally {
      clearTimeout(limite);
      iniciarGoogle(null);
    }
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado) return;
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
        actualizarSesion();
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
  if (modo === "privado" && cuenta) return <>
    <form className="usuario" onSubmit={enviar}>
      <strong>{cuenta.nombre}</strong>
      <button className="text-link" disabled={ocupado}><LogOut size={18} /> Cerrar sesión</button>
    </form>
    {mensaje && <p role="alert">{mensaje}</p>}
    <Espacio key={cuenta.id + cuenta.roles.join()} cuenta={cuenta}
      alGuardar={nombre => identificar(actual => actual?.id === cuenta.id ? { ...actual, nombre } : actual)} />
  </>;

  return <form className="panel acceso" key={modo} onSubmit={enviar}>
    <h2>{registro ? "Crear cuenta" : "Iniciar sesión"}</h2>
    {registro && <p>Tu cuenta se creará con el rol de investigador. Solo los administradores pueden asignar otros roles.</p>}
    <button className="btn google" type="button" onClick={google} disabled={enviando}>
      <svg width="20" height="20" viewBox="0 0 18 18" aria-hidden="true">
        <path fill="#4285F4" d="M17.64 9.205c0-.638-.057-1.252-.164-1.841H9v3.482h4.844a4.14 4.14 0 0 1-1.796 2.715v2.259h2.909c1.702-1.567 2.683-3.875 2.683-6.615Z"/>
        <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.957-2.18l-2.909-2.259c-.805.54-1.835.859-3.048.859-2.344 0-4.328-1.583-5.037-3.71H.956v2.332A9 9 0 0 0 9 18Z"/>
        <path fill="#FBBC05" d="M3.963 10.71A5.41 5.41 0 0 1 3.682 9c0-.594.102-1.17.281-1.71V4.958H.956A9 9 0 0 0 0 9c0 1.45.344 2.824.956 4.042Z"/>
        <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.441 1.346l2.581-2.581C13.463.893 11.426 0 9 0A9 9 0 0 0 .956 4.958L3.963 7.29C4.672 5.163 6.656 3.58 9 3.58Z"/>
      </svg>
      {intentoGoogle ? "Cancelar acceso con Google" : "Continuar con Google"}
    </button>
    {mensaje && <p role="alert">{mensaje}</p>}
    <span className="alternativa">o con tu correo electrónico</span>
    {registro && <label>Nombre completo<input name="nombre" autoComplete="name" required maxLength={180} /></label>}
    <label>Correo electrónico<input name="email" type="email" autoComplete="username" required /></label>
    <label>Contraseña<input name="password" type="password" autoComplete={registro ? "new-password" : "current-password"} required minLength={registro ? 8 : 1} /></label>
    {registro && <>
      <small>Usá al menos 8 caracteres.</small>
      <label>Confirmar contraseña<input name="passwordConfirm" type="password" autoComplete="new-password" required /></label>
    </>}
    <button className="btn primary" disabled={ocupado}>{registro ? "Registrarme" : "Ingresar"} <ArrowRight size={18} /></button>
    <button className="text-link" type="button" disabled={ocupado} onClick={() => {
      cambiar(registro ? "ingreso" : "registro");
      avisar("");
    }}>{registro ? "Ya tengo cuenta · Ingresar" : "Crear una cuenta"}</button>
  </form>;
}
