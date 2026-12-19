import { connection } from "next/server";
import { convocatoria } from "../../convocatoria";

export async function GET() {
  await connection();
  return Response.json(convocatoria(), { headers: { "Cache-Control": "no-store" } });
}
