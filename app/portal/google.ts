const ruta = "/api/sesion/google";

export class ErrorGoogle extends Error {}

export async function accederConGoogle(signal: AbortSignal) {
  // Abrir durante el clic para que los navegadores móviles permitan la ventana.
  const ventana = window.open("about:blank", "_blank", "popup,width=520,height=660");
  if (!ventana) throw new ErrorGoogle("Permití las ventanas emergentes para continuar con Google.");
  ventana.opener = null;

  async function solicitar(method: string, datos?: { state: string; code?: string }) {
    const r = await fetch(ruta, {
      method, signal, cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: datos && JSON.stringify(datos),
    });
    const salida = await r.json();
    if (!r.ok) throw new ErrorGoogle(salida.error);
    return salida;
  }

  let cerrar: (() => void) | undefined;
  try {
    const [{ default: PocketBase, BaseAuthStore }, { origen }] = await Promise.all([
      import("pocketbase"), solicitar("GET"),
    ]);
    signal.throwIfAborted();
    // Una conexión anónima por intento. El navegador nunca recibe los tokens.
    const { realtime } = new PocketBase(origen, new BaseAuthStore());
    const datos = await new Promise<{state: string; code: string}>((resolve, reject) => {
      const cancelar = () => reject(new Error("Se interrumpió el acceso con Google."));
      signal.addEventListener("abort", cancelar, { once: true });
      realtime.onDisconnect = activos => { if (activos.length) cancelar(); };
      cerrar = () => {
        signal.removeEventListener("abort", cancelar);
        void realtime.unsubscribe().catch(() => {});
      };

      realtime.subscribe("@oauth2", evento => {
        if (!evento.state || evento.state !== realtime.clientId || evento.error || !evento.code)
          return cancelar();
        resolve({ state: evento.state, code: evento.code });
      }).then(async () => {
        const { url } = await solicitar("POST", { state: realtime.clientId });
        if (ventana.closed || signal.aborted) return cancelar();
        ventana.location.replace(url);
      }).catch(reject);
    });
    await solicitar("PUT", datos);
  } finally {
    cerrar?.();
    ventana.close();
  }
}
