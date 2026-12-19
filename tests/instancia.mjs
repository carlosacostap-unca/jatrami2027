import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { mkdtemp, rm, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as pausa } from "node:timers/promises";

export async function puertoLibre() {
  const socket = createServer().listen(0, "127.0.0.1");
  await once(socket, "listening");
  const { port } = socket.address();
  await new Promise(resolve => socket.close(resolve));
  return port;
}

export async function iniciar(cmd, args, url, env = {}) {
  const hijo = spawn(cmd, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, ...env } });
  let diagnostico = "";
  for (const salida of [hijo.stdout, hijo.stderr]) {
    salida.on("data", datos => { diagnostico = (diagnostico + datos).slice(-1500); });
  }
  const detener = async () => {
    if (hijo.exitCode !== null || hijo.signalCode) return;
    const fin = once(hijo, "exit");
    hijo.kill();
    await fin;
  };
  for (let i = 0; i < 140 && hijo.exitCode === null; i++) {
    const r = await fetch(url).catch(() => null);
    if (r?.ok) return detener;
    await pausa(100);
  }
  await detener();
  throw new Error("No arrancó el servicio de prueba. " + diagnostico);
}

export async function instancia(t, previa = false) {
  if (!process.env.PB_BIN) throw Error("Definí PB_BIN con la ruta al ejecutable de prueba de PocketBase 0.43.3");
  const dir = await mkdtemp(join(tmpdir(), "jatrami-test-"));
  const host = "127.0.0.1:" + await puertoLibre();
  const url = "http://" + host;
  let parar;
  t.after(async () => {
    await parar?.();
    await rm(dir, { recursive: true, force: true, maxRetries: 4 });
  });
  const pb = {
    dir, url, clave: randomBytes(32).toString("hex"),
    migraciones: previa ? join(dir,"incremental") : resolve("pb_migrations"),
    async iniciar(datos = "datos", mapa = {}) {
      parar = await iniciar(process.env.PB_BIN, [
        "serve", "--http=" + host, "--dir=" + join(dir, datos),
        "--migrationsDir=" + pb.migraciones, "--automigrate=false",
        "--hooksDir=" + join(dir, "hooks"), "--publicDir=" + join(dir, "public"),
      ], url + "/api/health", { PB_PORTAL_KEY: pb.clave, JATRAMI_MAPA_VERIFICADO: JSON.stringify(mapa) });
    },
    detener: () => parar(),
  };
  await mkdir(pb.migraciones,{recursive:true});
  pb.password = crypto.randomUUID();
  execFileSync(process.env.PB_BIN,["superuser","upsert","admin@example.org",pb.password,
    "--dir="+join(dir,"datos"),"--migrationsDir="+join(dir,"vacio"),"--automigrate=false"],
    {windowsHide:true,stdio:"ignore"});
  await pb.iniciar();
  return pb;
}
