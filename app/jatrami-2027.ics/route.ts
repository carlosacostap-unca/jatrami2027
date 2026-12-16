import { connection } from "next/server";
import { convocatoria } from "../convocatoria";
import { encuentro, fechasDe } from "../jornadas";

function diaSiguiente(iso: string) {
  const fecha = new Date(iso);
  fecha.setUTCDate(fecha.getUTCDate() + 1);
  return fecha.toISOString().slice(0, 10);
}

export async function GET() {
  await connection();
  const eventos: { inicio: string; titulo: string; fin?: string; lugar?: string }[] = [
    ...fechasDe(convocatoria()),
    encuentro,
  ];
  const calendario = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//JATRAMI//Catamarca 2027//ES",
    "CALSCALE:GREGORIAN",
    ...eventos.flatMap((evento) => [
      "BEGIN:VEVENT",
      `UID:jatrami-2027-${evento.inicio}@tecno.unca.edu.ar`,
      "DTSTAMP:20261216T000000Z",
      `DTSTART;VALUE=DATE:${evento.inicio.replaceAll("-", "")}`,
      // El fin de un evento de día completo en iCalendar es exclusivo.
      `DTEND;VALUE=DATE:${diaSiguiente(evento.fin ?? evento.inicio).replaceAll("-", "")}`,
      `SUMMARY:JATRAMI 2027 - ${evento.titulo}`,
      ...(evento.lugar ? [`LOCATION:${evento.lugar}`] : []),
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
    "",
  ].join("\r\n");

  return new Response(calendario, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="jatrami-2027.ics"',
    },
  });
}
