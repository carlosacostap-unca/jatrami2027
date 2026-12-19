export const cientifico = "comiteacademico-jatrami@tecno.unca.edu.ar";
export const organizador = "comiteorganizador-jatrami@tecno.unca.edu.ar";
export const anfitriona = "La Facultad de Tecnología y Ciencias Aplicadas de la Universidad Nacional de Catamarca (UNCA) será la anfitriona y organizadora de esta edición.";

export const presentacion = {
  canal: "Los resúmenes se enviarán al Comité Científico exclusivamente a través de la plataforma de JATRAMI 2027.",
  plantilla: "Usá la plantilla para preparar un resumen de hasta 250 palabras en español, inglés o portugués. Incluí un solo título en cualquiera de esos tres idiomas.",
  requisitos: "Ingresá al portal, completá el título, indicá los autores en orden de firma, elegí el área temática y adjuntá el trabajo en PDF o DOCX.",
};

export const areas = [
  "Hidrometalurgia y pirometalurgia",
  "Modelado de procesos metalúrgicos",
  "Control y procesamiento de minerales",
  "Control y tratamiento de efluentes de plantas de tratamiento de minerales",
  "Biohidrometalurgia",
  "Inteligencia artificial en el tratamiento de minerales",
  "Minerales críticos",
  "Producción sustentable de litio: operación de pozos, procesamiento de salmueras y métodos de reinyección",
  "Otras técnicas aplicadas al procesamiento de minerales",
];

export const objetivos = [
  "Compartir resultados de investigación y experiencias profesionales en el procesamiento y tratamiento de minerales.",
  "Analizar tecnologías que mejoren la eficiencia de los procesos, reduzcan el impacto ambiental y favorezcan la recuperación y el reciclaje de materiales.",
  "Difundir aplicaciones de la inteligencia artificial y las tecnologías digitales en el procesamiento de minerales.",
  "Vincular a universidades, centros de investigación, empresas y organismos públicos para impulsar la investigación aplicada y la transferencia de conocimientos.",
  "Promover la participación de estudiantes de carreras relacionadas con la minería y la difusión de sus trabajos, experiencias e investigaciones para fortalecer su formación científica y profesional.",
];

export const fechasDe = ({ primero, ultimo }: { primero: string; ultimo: string }) => [
  { inicio: primero, titulo: "Apertura de recepción de resúmenes" },
  { inicio: ultimo, titulo: "Cierre de recepción de resúmenes" },
  { inicio: "2027-04-30", titulo: "Fecha límite para notificar la aceptación de resúmenes" },
  { inicio: "2027-05-21", titulo: "Entrega de trabajos completos" },
];

export const encuentro = {
  inicio: "2027-10-13",
  fin: "2027-10-15",
  titulo: "Jornadas Argentinas de Tratamiento de Minerales",
  lugar: "San Fernando del Valle de Catamarca",
};

const formato = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "long",
  timeZone: "UTC",
});

export function fechaLarga(iso: string) {
  return formato.format(new Date(iso));
}
