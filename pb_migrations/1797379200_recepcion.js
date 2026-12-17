migrate((app) => {
  const clave = $os.getenv("PB_PORTAL_KEY");
  if (!/^[a-f0-9]{64}$/.test(clave)) throw new Error("Configurá PB_PORTAL_KEY antes de migrar.");
  const portal = '@request.headers.x_jatrami_portal = "' + clave + '"';
  const cuenta = new Collection({
    type: "auth", name: "investigadores",
    fields: [{ type: "text", name: "nombre", required: true, max: 180 }],
    createRule: portal,
    viewRule: '@request.auth.collectionName = "investigadores" && id = @request.auth.id',
    listRule: null, updateRule: null, deleteRule: null, manageRule: null,
    passwordAuth: { enabled: true, identityFields: ["email"] },
    oauth2: { mappedFields: { name: "nombre" } },
    authToken: { duration: 28800 },
  });
  app.save(cuenta);

  const usuario = '@request.auth.collectionName = "investigadores" && @request.auth.id != ""';
  const propio = usuario + " && investigador = @request.auth.id";
  const entregas = new Collection({
    type: "base", name: "resumenes",
    listRule: propio, viewRule: propio,
    createRule: portal + " && " + usuario + " && @request.body.investigador = @request.auth.id",
    updateRule: null, deleteRule: null,
    fields: [
      { type: "relation", name: "investigador", required: true, collectionId: cuenta.id, maxSelect: 1 },
      { type: "text", name: "titulo", required: true, max: 500 },
      { type: "json", name: "autores", required: true, maxSize: 65536 },
      { type: "select", name: "area", required: true, maxSelect: 1, values: ["Hidrometalurgia y pirometalurgia",
        "Modelado de procesos metalúrgicos",
        "Control y procesamiento de minerales",
        "Control y tratamiento de efluentes de plantas de tratamiento de minerales",
        "Biohidrometalurgia",
        "Inteligencia artificial en el tratamiento de minerales",
        "Minerales críticos",
        "Otras técnicas aplicadas al procesamiento de minerales",
        "Trabajos finales o de investigación de estudiantes"] },
      { type: "file", name: "documento", required: true, protected: true, maxSelect: 1,
        maxSize: 10485760, mimeTypes: [
          "application/pdf",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ] },
      { type: "text", name: "claveEnvio", required: true, max: 36 },
      { type: "text", name: "huella", required: true, pattern: "^[a-f0-9]{64}$" },
      { type: "autodate", name: "created", onCreate: true },
    ],
  });
  entregas.addIndex("idx_intento", true, "investigador, claveEnvio", "");
  app.save(entregas);
}, () => {
  throw new Error("Conservar las cuentas y las entregas. Restaurar desde copia si corresponde.");
});
