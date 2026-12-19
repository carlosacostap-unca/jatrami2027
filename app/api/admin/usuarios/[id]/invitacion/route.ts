import { ClientResponseError } from "pocketbase";
import { autenticado, ErrorPortal, opcionesAlta, respuesta } from "../../../../servicio";
import { solicitarInvitacion } from "../../invitacion";

export const POST = autenticado(async (req, pb) => {
  const id = req.nextUrl.pathname.split("/").at(-2) ?? "";
  if (!/^[a-z0-9]{15}$/.test(id)) throw new ErrorPortal("Cuenta inválida.");
  const { items } = await pb.collection("users").getList(1, 1, {
    ...opcionesAlta(), fields: "verified,email", filter: pb.filter("id = {:id}", { id }), skipTotal: true,
  }).catch(e => {
    if (e instanceof ClientResponseError && e.status === 403) throw new ErrorPortal("Acceso denegado.", 403);
    throw e;
  });
  if (!items.length) throw new ErrorPortal("Cuenta no disponible.", 404);
  if (items[0].verified) throw new ErrorPortal("La cuenta ya está verificada.", 409);
  if (!await solicitarInvitacion(items[0].email))
    throw new ErrorPortal("No pudimos solicitar la invitación. Volvé a intentarlo más tarde.", 503);
  return respuesta({ invitacion: true });
}, "administrador");
