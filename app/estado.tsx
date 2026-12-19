import { connection } from "next/server";
import { convocatoria } from "./convocatoria";
import { AvisoConvocatoria } from "./aviso-convocatoria";

export async function Estado({ circular = false }) {
  await connection();
  return <AvisoConvocatoria inicial={convocatoria()} circular={circular} />;
}
