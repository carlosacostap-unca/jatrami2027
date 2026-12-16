import { cuenta, endpoint } from "../servicio";

export const POST = endpoint(req => cuenta(req, true));
