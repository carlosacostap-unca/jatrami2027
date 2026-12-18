import { autenticado, cuenta, endpoint, respuesta, rolesActuales, sesion } from "../servicio";

export const GET = autenticado(async (req, pb) => {
  // El vencimiento corresponde a la cookie original, no al token renovado en el servidor.
  const payload = req.cookies.get("jatrami_sesion")!.value.split(".")[1];
  const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
  return respuesta({ id: pb.authStore.record!.id, nombre: pb.authStore.record!.name, roles: rolesActuales(pb), restante: exp * 1000 - Date.now() });
});
export const POST = endpoint(req => cuenta(req, false));
export const DELETE = endpoint(async () => sesion(respuesta({ salida: true })));
