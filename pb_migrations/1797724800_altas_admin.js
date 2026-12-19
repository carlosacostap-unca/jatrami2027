migrate(app => {
  const ajustes = app.settings();
  if (!ajustes.batch.enabled) throw Error("Activá los lotes del portal antes de habilitar altas administrativas.");
  if (ajustes.batch.maxRequests < 3) {
    ajustes.batch.maxRequests = 3;
    app.save(ajustes);
  }
}, () => {
  // Conservar el límite configurado por el operador.
});
