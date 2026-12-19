import { ClientResponseError } from "pocketbase";
import { cliente, cuerpo, endpoint, ErrorPortal, respuesta } from "../servicio";

export const POST = endpoint(async req => {
  const datos = await (await cuerpo(req, 8192)).json().catch(() => null);
  if (typeof datos?.token !== "string" || !datos.token || typeof datos.password !== "string" ||
      typeof datos.passwordConfirm !== "string" || Object.keys(datos).length !== 3)
    throw new ErrorPortal("Revisá el enlace y los datos de la contraseña.");
  if (datos.password.length < 8) throw new ErrorPortal("Usá una contraseña de al menos 8 caracteres.");
  if (datos.password !== datos.passwordConfirm) throw new ErrorPortal("Las contraseñas no coinciden.");
  try {
    await cliente().collection("users").confirmPasswordReset(
      datos.token, datos.password, datos.passwordConfirm, { redirect: "error" },
    );
    return respuesta({ guardada: true });
  } catch (e) {
    if (e instanceof ClientResponseError && e.status === 400)
      throw new ErrorPortal("El enlace no es válido o venció. Pedí una nueva invitación al administrador.");
    throw e;
  }
});
