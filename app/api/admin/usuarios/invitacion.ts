import { cliente } from "../../servicio";

// La solicitud de correo es posterior a la transacción. Que PocketBase la
// acepte no confirma que el proveedor haya entregado el mensaje.
export async function solicitarInvitacion(email: string) {
  try {
    return await cliente().collection("users").requestPasswordReset(email, { redirect: "error" });
  } catch {
    return false;
  }
}
