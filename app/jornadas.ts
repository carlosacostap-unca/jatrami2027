export const cientifico = "comiteacademico-jatrami@tecno.unca.edu.ar";
export const organizador = "comiteorganizador-jatrami@tecno.unca.edu.ar";

export const presentacion = {
  canal: "Los resúmenes se presentarán exclusivamente a través de la aplicación de JATRAMI 2027.",
  requisitos: "Para presentar tu trabajo, tendrás que registrarte, completar el título, indicar los autores en orden de firma, elegir el área temática y adjuntar un archivo PDF o DOCX.",
  estado: "La carga de resúmenes aún no está habilitada.",
};

export const areas = [
  "Hidrometalurgia y pirometalurgia",
  "Modelado de procesos metalúrgicos",
  "Control y procesamiento de minerales",
  "Control y tratamiento de efluentes de plantas de tratamiento de minerales",
  "Biohidrometalurgia",
  "Inteligencia artificial en el tratamiento de minerales",
  "Minerales críticos",
  "Otras técnicas aplicadas al procesamiento de minerales",
  "Trabajos finales o de investigación de estudiantes",
];

export const objetivos = [
  "Compartir resultados de investigación y experiencias profesionales en el procesamiento y tratamiento de minerales.",
  "Analizar tecnologías que mejoren la eficiencia de los procesos, reduzcan el impacto ambiental y favorezcan la recuperación y el reciclaje de materiales.",
  "Difundir aplicaciones de la inteligencia artificial y las tecnologías digitales en el procesamiento de minerales.",
  "Vincular a universidades, centros de investigación, empresas y organismos públicos para impulsar la investigación aplicada y la transferencia de conocimientos.",
  "Promover la presentación de trabajos de estudiantes de Ingeniería de Minas e Ingeniería en Metalurgia Extractiva.",
];

export const fechas = [
  { inicio: "2026-12-21", titulo: "Apertura de recepción de resúmenes" },
  { inicio: "2027-03-15", titulo: "Cierre de recepción de resúmenes" },
  { inicio: "2027-04-30", titulo: "Notificación de aceptación de resúmenes" },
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
