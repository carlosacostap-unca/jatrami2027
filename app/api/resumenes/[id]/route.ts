import { ClientResponseError } from "pocketbase";
import { investigador as comoInvestigador, ErrorPortal, privado } from "../../servicio";

export const GET = comoInvestigador(async (req, pb, investigador) => {
  const id = req.nextUrl.pathname.split("/").at(-1) ?? "";
  const ausente = new ErrorPortal("Documento no disponible.",404);
  if (!/^[a-z0-9]{15}$/.test(id)) throw ausente;
  const registro = await pb.collection("resumenes").getOne(id).catch(e => {
    if (e instanceof ClientResponseError && [403,404].includes(e.status)) throw ausente;
    throw e;
  });
  if (registro.investigador !== investigador) throw ausente;
  const token = await pb.files.getToken();
  const archivo = await fetch(pb.files.getURL(registro, registro.documento, { token }), {
    cache:"no-store", redirect:"error", signal:AbortSignal.timeout(30000),
  });
  if (!archivo.ok) throw ausente;
  const ext = registro.documento.endsWith(".pdf") ? "pdf" : "docx";
  return new Response(archivo.body, {headers:{
    ...privado,
    "Content-Disposition": `attachment; filename="resumen-${id}.${ext}"`,
    "Content-Type": "application/octet-stream",
    "X-Content-Type-Options":"nosniff",
  }});
});
