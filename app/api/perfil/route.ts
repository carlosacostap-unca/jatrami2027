import { type RecordModel } from "pocketbase";
import { cuerpo, ErrorPortal, investigador, opcionesAlta, respuesta } from "../servicio";

function publico({ institucion, pais, orcid }: RecordModel) {
  return respuesta({ institucion, pais, orcid });
}

export const GET = investigador(async (_, pb, id) =>
  publico(await pb.collection("investigadores").getOne(id)));

export const PUT = investigador(async (req, pb, id) => {
  const datos = await (await cuerpo(req, 4096)).json().catch(() => null);
  const campos = ["institucion", "pais", "orcid"];
  if (!datos || Object.keys(datos).length !== campos.length || campos.some(k => typeof datos[k] !== "string"))
    throw new ErrorPortal("Revisá los campos del perfil.");
  const institucion = datos.institucion.trim();
  const pais = datos.pais.trim();
  const orcid = datos.orcid.trim().toUpperCase();
  if (institucion.length > 200 || pais.length > 100)
    throw new ErrorPortal("Revisá la longitud de la institución o el país.");
  if (orcid && !/^\d{4}-\d{4}-\d{4}-\d{3}[0-9X]$/.test(orcid))
    throw new ErrorPortal("Usá el formato de ORCID 0000-0000-0000-000X.");
  return publico(await pb.collection("investigadores").update(id, { institucion, pais, orcid }, opcionesAlta()));
});
