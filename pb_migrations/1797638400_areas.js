migrate((app) => {
  const trabajos = app.findCollectionByNameOrId("resumenes");
  const campo = trabajos.fields.getByName("area");
  const anterior = "Trabajos finales o de investigación de estudiantes";
  const litio = "Producción sustentable de litio: operación de pozos, procesamiento de salmueras y métodos de reinyección";
  const opciones = Array.from(campo.values);
  if (opciones.includes(litio) && !opciones.includes(anterior)) return;
  if (opciones.pop() !== anterior || opciones.includes(litio))
    throw new Error("Revisá las áreas temáticas antes de actualizar la convocatoria.");
  if (app.findRecordsByFilter(trabajos.id, "area = {:area}", "", 1, 0, { area: anterior }).length)
    throw new Error("Hay trabajos en el área anterior. Conservarlos y revisar su clasificación antes de migrar.");
  opciones.splice(opciones.length - 1, 0, litio);
  campo.values = opciones;
  app.save(trabajos);
}, () => {
  throw new Error("Conservar los trabajos de litio. Revisar las entregas antes de revertir las áreas.");
});
