"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

export function Clave() {
  const token = useRef("");
  const [aviso, informar] = useState("");
  const [ocupado, esperar] = useState(false);
  const [guardada, confirmar] = useState(false);

  useEffect(() => {
    // El fragmento no viaja en la URL de la solicitud ni se guarda en el historial.
    if (!location.hash) return;
    token.current = location.hash.slice(1);
    history.replaceState(history.state, "", location.pathname);
  }, []);

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado) return;
    if (!token.current) return informar("Abrí el enlace completo que recibiste por correo.");
    const datos = Object.fromEntries(new FormData(e.currentTarget));
    if (datos.password !== datos.passwordConfirm) return informar("Las contraseñas no coinciden.");
    esperar(true); informar("");
    try {
      const r = await fetch("/api/clave", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...datos, token: token.current }),
      });
      if (!r.ok) return informar((await r.json()).error);
      token.current = "";
      confirmar(true);
    } catch { informar("No se pudo confirmar el cambio. Volvé a intentarlo."); }
    finally { esperar(false); }
  }

  if (guardada) return <section className="panel acceso">
    <p role="status">Contraseña guardada. Ya podés ingresar con tu correo y contraseña.</p>
    <Link className="btn primary" href="/portal">Ir al portal</Link>
  </section>;
  return <form className="panel acceso" method="post" onSubmit={guardar}>
    <p>Elegí una contraseña de al menos 8 caracteres para ingresar al portal.</p>
    <label>Nueva contraseña<input name="password" type="password" autoComplete="new-password" required minLength={8} /></label>
    <label>Confirmar contraseña<input name="passwordConfirm" type="password" autoComplete="new-password" required minLength={8} /></label>
    {aviso && <p role="alert">{aviso}</p>}
    <button className="btn primary" disabled={ocupado}>Guardar contraseña</button>
    <Link className="text-link" href="/portal">Volver al portal</Link>
  </form>;
}
