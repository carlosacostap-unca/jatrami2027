import { ClientResponseError, type RecordModel } from "pocketbase";
import { convocatoria, limite } from "../../convocatoria";
import { fechaLarga } from "../../jornadas";
import { investigador as comoInvestigador, cuerpo, ErrorPortal, opcionesAlta, respuesta } from "../servicio";
import { validar } from "./documento";

function publico({id,titulo,area,autores,created,documento}: RecordModel) {
  return {id,titulo,area,autores,created,formato:documento.split(".").pop().toUpperCase()};
}

export const GET = comoInvestigador(async (_, pb) => {
  const trabajos = await pb.collection("resumenes").getFullList({ sort: "-created" });
  return respuesta({ trabajos: trabajos.map(publico), convocatoria: convocatoria() });
});

export const POST = comoInvestigador(async (req, pb, investigador) => {
  const datos = await cuerpo(req, limite + 1024 * 1024);
  const form = await datos.formData().catch(() => { throw new ErrorPortal("Formulario inválido."); });
  const envio = await validar(form);
  const trabajos = pb.collection("resumenes");
  const anterior = async () => {
    const { items } = await trabajos.getList(1, 1, {
      filter: pb.filter("investigador = {:id} && claveEnvio = {:clave}", {id:investigador,clave:envio.claveEnvio}),
    });
    const previo = items[0];
    if (!previo) return null;
    if (previo.huella !== envio.huella)
      throw new ErrorPortal("El intento ya tiene otro trabajo registrado. Revisá Mis resúmenes antes de iniciar otro envío.", 409);
    return respuesta(publico(previo));
  };

  // Una respuesta perdida se recupera incluso si ya cerró la convocatoria.
  const existente = await anterior();
  if (existente) return existente;
  const plazo = convocatoria();
  if (plazo.estado !== "abierta")
    throw new ErrorPortal(`${plazo.mensaje} Del ${fechaLarga(plazo.primero)} al ${fechaLarga(plazo.ultimo)} inclusive (Catamarca).`,403);
  try {
    const creado = await trabajos.create({ ...envio, investigador }, opcionesAlta());
    return respuesta(publico(creado), 201);
  } catch (e) {
    // El índice único arbitra dos solicitudes concurrentes con la misma clave.
    const recuperado = await anterior();
    if (recuperado) return recuperado;
    if (e instanceof ClientResponseError && e.status === 400)
      throw new ErrorPortal("La entrega no pudo guardarse. Revisá los datos y el archivo.");
    throw e;
  }
});
