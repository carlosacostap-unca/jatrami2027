// La edición de roles sigue reservada al lote administrativo.
function reglaNombre(clave, administrativa) {
  if (!/^[a-f0-9]{64}$/.test(clave) || !administrativa) throw Error("Revisar la configuración del portal.");
  const propio = [
    '@request.auth.collectionName = "users"', 'id = @request.auth.id',
    '@request.auth.roles:length > 0', '@request.context = "default"',
    '@request.headers.x_jatrami_portal = "' + clave + '"',
    '@request.body.name:isset = true',
    ...["roles","versionRoles","email","verified","emailVisibility","password","tokenKey","avatar"]
      .map(campo => "@request.body." + campo + ":isset = false"),
  ];
  return "(" + administrativa + ") || (" + propio.join(" && ") + ")";
}

function migrarNombre(app, revertir) {
  const usuarios = app.findCollectionByNameOrId("users");
  const anterior = usuarios.listRule + ' && @request.context = "batch" && @request.body.versionRoles:isset = true';
  const nueva = reglaNombre($os.getenv("PB_PORTAL_KEY"), anterior);
  if (!usuarios.listRule || String(usuarios.updateRule) !== (revertir ? nueva : anterior))
    throw Error("La regla de usuarios no coincide con la esperada.");
  usuarios.updateRule = revertir ? anterior : nueva;
  app.save(usuarios);
}

migrate(app => migrarNombre(app, false), app => migrarNombre(app, true));
