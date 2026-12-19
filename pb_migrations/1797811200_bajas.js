// También se usa desde scripts/esquema-pocketbase.mjs para la actualización por API.
function esquemaBajas(admin) {
  const vista = {
    type: "view", name: "impacto_bajas", listRule: null, viewRule: admin,
    viewQuery: "SELECT u.id AS id, COUNT(r.id) AS cantidad, (u.id || '_' || u.versionRoles || '_' || COUNT(r.id)) AS control FROM users u LEFT JOIN investigadores i ON i.usuario = u.id LEFT JOIN resumenes r ON r.investigador = i.id GROUP BY u.id",
  };
  return {
    vista,
    destinatario: { type: "text", name: "destinatario", required: true, max: 32 },
    origenes: ["portal", "inicial", "baja"],
    crear: admin + ' && @request.context = "batch" && @request.body.actor = @request.auth.id && (@request.body.origen = "portal" || @request.body.origen = "baja")',
    borrar: admin + ' && @request.context = "batch" && id != @request.auth.id' +
      ' && @collection.impacto_bajas.id ?= id && @collection.impacto_bajas.control ?= @request.headers.x_jatrami_baja',
  };
}

migrate(app => {
  const usuarios = app.findCollectionByNameOrId("users");
  const perfiles = app.findCollectionByNameOrId("investigadores");
  const trabajos = app.findCollectionByNameOrId("resumenes");
  const historial = app.findCollectionByNameOrId("cambios_roles");
  if (!usuarios.listRule || String(historial.listRule) !== String(usuarios.listRule) ||
      historial.fields.getByName("destinatario").collectionId !== usuarios.id)
    throw Error("Revisar las reglas administrativas y la auditoría antes de migrar.");
  const modelo = esquemaBajas(usuarios.listRule);
  // Conservar el ID aun cuando desaparezca el registro de autenticación.
  const anterior = historial.fields.getByName("destinatario");
  historial.indexes = historial.indexes.filter(sql => !sql.includes("idx_version_roles"));
  anterior.name = "vinculoPrevio";
  app.save(historial);
  historial.fields.add(new TextField(modelo.destinatario));
  app.save(historial);
  app.db().newQuery("UPDATE cambios_roles SET destinatario=vinculoPrevio").execute();
  historial.fields.removeById(anterior.id);
  historial.addIndex("idx_version_roles", true, "destinatario, version", "");
  historial.fields.getByName("origen").values = modelo.origenes;
  historial.createRule = modelo.crear;
  app.save(historial);

  perfiles.fields.getByName("usuario").cascadeDelete = true;
  trabajos.fields.getByName("investigador").cascadeDelete = true;
  app.save(perfiles);
  app.save(trabajos);
  app.save(new Collection(modelo.vista));
  usuarios.deleteRule = modelo.borrar;
  app.save(usuarios);
}, () => { throw Error("Restaurar desde una copia verificada para recuperar las relaciones anteriores."); });
