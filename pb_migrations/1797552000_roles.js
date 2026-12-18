// El verificador local utiliza la misma definición que la migración.
function esquemaRoles(clave, uid, perfilId) {
  if (!/^[a-f0-9]{64}$/.test(clave)) throw Error("Falta PB_PORTAL_KEY");
  const portal = '@request.headers.x_jatrami_portal = "' + clave + '"';
  const sesion = '@request.auth.collectionName = "users" && @request.auth.id != ""';
  const admin = sesion + ' && @request.auth.roles ~ "administrador" && ' + portal;
  const invest = sesion + ' && @request.auth.roles ~ "investigador"';
  const propio = invest + " && usuario = @request.auth.id";
  const trabajo = invest + " && investigador.usuario = @request.auth.id";
  const roles = ["investigador", "evaluador", "administrador"];
  const relacion = (name, collectionId) => ({ type:"relation", name, collectionId, maxSelect:1, required:true });
  const numero = name => ({ type:"number", name, onlyInt:true, min:0 });
  return [
    {
      name:"users", type:"auth", listRule:admin, viewRule:'(' + sesion + ' && id = @request.auth.id) || (' + admin + ')',
      createRule:portal + ' && roles:length = 1 && roles ~ "investigador" && versionRoles = 0',
      updateRule:admin + ' && @request.context = "batch" && @request.body.versionRoles:isset = true',
      deleteRule:null, manageRule:null, authRule:"",
      passwordAuth:{enabled:true,identityFields:["email"]}, authToken:{duration:28800},
      oauth2:{mappedFields:{name:"name"}},
      fields:[{type:"select",name:"roles",values:roles,maxSelect:3}, numero("versionRoles")],
    },
    {
      name:"investigadores",type:"base",listRule:propio,viewRule:propio,
      createRule:invest + " && " + portal + " && @request.body.usuario = @request.auth.id",
      updateRule:propio + " && " + portal + " && @request.body.usuario:changed = false",deleteRule:null,
      fields:[relacion("usuario",uid),{type:"text",name:"institucion",max:200},
        {type:"text",name:"pais",max:100},{type:"text",name:"orcid",max:19,pattern:"^[0-9]{4}-[0-9]{4}-[0-9]{4}-[0-9]{3}[0-9X]$"}],
      indexes:["CREATE UNIQUE INDEX idx_perfil_usuario ON investigadores (usuario)"],
    },
    {
      name:"resumenes",type:"base",listRule:trabajo,viewRule:trabajo,
      createRule:portal + " && " + trabajo, updateRule:null,deleteRule:null,
      fields:[relacion("investigador",perfilId)],
    },
    {
      name:"cambios_roles",type:"base",listRule:admin,viewRule:null,
      createRule:admin + ' && @request.context = "batch" && @request.body.actor = @request.auth.id && @request.body.origen = "portal"',
      updateRule:null,deleteRule:null,
      fields:[numero("secuencia"),numero("version"),{type:"text",name:"actor",required:true,max:32},
        relacion("destinatario",uid),{type:"select",name:"origen",values:["portal","inicial"],maxSelect:1,required:true},
        ...["anteriores","nuevos"].map(name=>({type:"select",name,values:roles,maxSelect:3})),
        {type:"autodate", name:"created",onCreate:true}],
      indexes:["CREATE UNIQUE INDEX idx_orden_roles ON cambios_roles (secuencia)",
        "CREATE UNIQUE INDEX idx_version_roles ON cambios_roles (destinatario, version)"],
    },
  ];
}

migrate(app => {
  const clave = $os.getenv("PB_PORTAL_KEY");
  const usuarios = app.findCollectionByNameOrId("users");
  const anterior = app.findCollectionByNameOrId("investigadores");
  const trabajos = app.findCollectionByNameOrId("resumenes");
  const relacion = trabajos.fields.getByName("investigador");
  if (usuarios.type !== "auth" || anterior.type !== "auth" || relacion.collectionId !== anterior.id ||
      usuarios.fields.getByName("roles") || usuarios.fields.getByName("versionRoles"))
    throw Error("Esquema de origen incompatible");
  if (app.findAllCollections().some(c=>c.fields.some(f=>f.type==="relation" && f.collectionId===anterior.id &&
      (c.id!==trabajos.id || f.name!=="investigador"))))
    throw Error("Hay referencias adicionales a la colección anterior");
  const mapa = JSON.parse($os.getenv("JATRAMI_MAPA_VERIFICADO") || "{}");
  const cantidad = app.countRecords(anterior);
  if (app.countRecords(usuarios) || app.countRecords("_externalAuths") ||
      cantidad !== Object.keys(mapa).length || (!cantidad && app.countRecords(trabajos)))
    throw Error("Hay datos. Detener el corte y conciliar identidades en una copia.");
  const [cuenta,perfil,,auditoria] = esquemaRoles(clave,usuarios.id,"");
  // Clausurar la colección anterior antes de reutilizar el nombre.
  anterior.name = "investigadores_legacy";
  anterior.authRule = anterior.createRule = anterior.listRule = anterior.viewRule = null;
  anterior.updateRule = anterior.deleteRule = anterior.manageRule = null;
  anterior.oauth2.enabled = false;
  anterior.passwordAuth.enabled = false;
  app.save(anterior);
  const {fields,...opciones} = cuenta;
  unmarshal(opciones,usuarios);
  usuarios.fields.getByName("email").required = true;
  usuarios.fields.getByName("name").required = true;
  usuarios.fields.getByName("name").max = 180;
  usuarios.fields.add(new SelectField(fields[0]),new NumberField(fields[1]));
  app.save(usuarios);
  const perfiles = new Collection(perfil);
  app.save(perfiles);
  app.save(new Collection(auditoria));

  // Solo para una correspondencia aprobada de cuentas locales, sin OAuth previo.
  for (const id of Object.keys(mapa)) {
    const origen = app.findRecordById(anterior,id);
    if (!/^[a-z0-9]{15}$/.test(mapa[id]) || mapa[id] === id) throw Error("Correspondencia inválida");
    const usuario = new Record(usuarios);
    usuario.id = mapa[id];
    usuario.set("name",origen.getString("nombre"));
    usuario.setEmail(origen.email());
    usuario.setVerified(origen.verified());
    usuario.set("emailVisibility",true);
    usuario.setRandomPassword();
    usuario.set("roles",["investigador"]);
    app.save(usuario);
    app.db().newQuery("UPDATE users SET password=(SELECT password FROM investigadores_legacy WHERE id={:old}) WHERE id={:uid}")
      .bind({old:id,uid:usuario.id}).execute();
    const ficha = new Record(perfiles);
    ficha.id = id;
    ficha.set("usuario",usuario.id);
    app.save(ficha);
  }
  const faltantes = new DynamicModel({total:0});
  app.db().newQuery("SELECT COUNT(*) AS total FROM resumenes WHERE investigador NOT IN (SELECT id FROM investigadores)").one(faltantes);
  if (faltantes.total) throw Error("Hay entregas sin titular");
  const entrega = esquemaRoles(clave,usuarios.id,perfiles.id)[2];
  // PocketBase inmoviliza el destino de una relación. Copiarla en la misma transacción.
  trabajos.indexes = trabajos.indexes.filter(sql=>!sql.includes("idx_intento"));
  trabajos.createRule = trabajos.viewRule = trabajos.listRule = null;
  relacion.name = "titularAnterior";
  app.save(trabajos);
  trabajos.fields.add(new RelationField(entrega.fields[0]));
  app.save(trabajos);
  app.db().newQuery("UPDATE resumenes SET investigador=titularAnterior").execute();
  trabajos.fields.removeById(relacion.id);
  trabajos.addIndex("idx_intento",true,"investigador, claveEnvio","");
  for (const k of ["listRule","viewRule","createRule","updateRule","deleteRule"]) trabajos[k] = entrega[k];
  app.save(trabajos);
  if (!cantidad) app.delete(anterior);
  const ajustes = app.settings();
  if (!ajustes.batch.enabled) {
    ajustes.batch.enabled = true;
    ajustes.batch.maxRequests = 2;
    ajustes.batch.timeout = 3;
    ajustes.batch.maxBodySize = 32768;
    app.save(ajustes);
  }
}, () => { throw Error("Restaurar el respaldo validado sin sobrescribir entregas."); });
