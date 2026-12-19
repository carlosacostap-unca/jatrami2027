# Portal de investigadores de JATRAMI 2027

El sitio usa Node 24 y el SDK de PocketBase desde Next.js. La versión de referencia para las [migraciones de PocketBase](https://pocketbase.io/docs/js-migrations/) es 0.43.3. Confirmar la versión del VPS antes de aplicarlas. El dominio público informado es `https://pb-jatrami2027.epixum.com`. Su endpoint de salud no acredita el aislamiento de las colecciones.

## Configuración

1. **Elegir la migración según el origen.** Una instancia nueva y vacía usa las migraciones de `pb_migrations` en orden. Si el esquema inicial se creó mediante la API, aplicar solo las migraciones incrementales pendientes. PocketBase y el servidor de Next.js requieren el mismo `PB_PORTAL_KEY` de 32 bytes aleatorios en hexadecimal durante la migración y la ejecución del portal respectivamente.
2. Mantener PocketBase en la red interna de Dokploy y permitir el acceso a su API de datos solo desde Next.js. Restringir por separado el panel administrativo y bloquear rutas públicas alternativas a la API. El calendario y la validación de documentos se controlan en Next.js. Las reglas de PocketBase por sí solas no sustituyen este aislamiento.
3. Copiar `.env.example` a `.env.local` para desarrollo. En Dokploy configurar las mismas variables de servidor. Usar en `POCKETBASE_URL` la dirección **privada** real del servicio (ejemplo `http://pocketbase:8090`) y en `APP_ORIGIN` el origen HTTPS exacto del sitio. No usar claves de administrador ni variables NEXT_PUBLIC. Sin conexión configurada el sitio público permanece accesible.
4. Ejecutar `npm ci`, `npm run build` y `npm start`. Mantener `RECEPCION=pendiente` hasta comprobar registro, reglas, red privada, restauración y descarga. Ajustar el proxy a 11 MiB de cuerpo total. El archivo puede ocupar como máximo **10 MiB** (10 485 760 bytes), en PDF o DOCX. El margen restante es para los campos y delimitadores del formulario.

### Áreas de la primera circular

Después de la migración de roles, `1797638400_areas.js` incorpora la producción sustentable de litio y retira la categoría independiente de trabajos estudiantiles. La migración se detiene si encuentra entregas en la categoría anterior. Crear un respaldo antes de ejecutarla. El VPS de JATRAMI ya recibió este cambio mediante la API. El formulario y la validación usan las nueve áreas de `app/jornadas.ts`.

### Acceso del portal

Configurar `PB_PORTAL_KEY` desde el almacén de secretos del servidor. Next.js añade `X-Jatrami-Portal` a las altas, escrituras de perfil, lectura del directorio y operaciones administrativas. El navegador nunca recibe esta clave. Las reglas de cada colección y las copias del esquema la contienen. Restringir sus exportaciones y actualizar todas las reglas que la usan al rotarla.

### Cuentas y permisos

`users` es la única colección de autenticación del portal. Las altas usan `emailVisibility` para el directorio privado del administrador. Las reglas de listado y lectura restringen quién puede consultar las cuentas. Nunca abrir esas reglas al público.

En **Mi perfil**, investigadores, evaluadores y administradores pueden consultar y actualizar únicamente su nombre completo (`users.name`, obligatorio, hasta 180 caracteres). La primera consulta de trabajos prepara el perfil de investigador. El portal conserva los datos académicos históricos sin solicitarlos y mantiene las firmas de las entregas.

Tras respaldar una instalación que ya tenga la migración de bajas, aplicar `1797897600_nombre.js` con `PB_PORTAL_KEY` o, en instalaciones gestionadas por API, ejecutar `migrarNombre(pb, clave)` de `scripts/nombre-pocketbase.mjs`. Usar una sola vía. La actualización por API envía solo `users.updateRule` y verifica que las demás opciones visibles se conserven.

El 19/12/2026 se aplicó la regla por API en PocketBase 0.43.3 de JATRAMI, con el respaldo previo `jatrami-antes-nombre-20261219140841.zip`. El inventario posterior coincidió con el esquema esperado y se conservaron los recuentos. No repetir la migración en el VPS.

El registro público con Google o con correo y contraseña asigna únicamente el rol investigador. Iniciar sesión de nuevo conserva los permisos vigentes. Solo los administradores pueden crear cuentas desde **Administración** o asignar y revocar roles en el portal. Los roles son combinables. El evaluador ve el estado de la etapa. Quitar el rol investigador suspende el acceso a sus propios trabajos sin borrarlos. Restituirlo recupera el historial.

En **Administración → Nuevo usuario** se ingresa el nombre completo y el correo, se eligen los roles iniciales y se revisan antes de confirmar. Para un correo que ya tiene cuenta, usar la búsqueda y **Editar roles**. La creación, la auditoría y la asignación inicial se guardan en una transacción de tres operaciones. Para una instalación con roles y áreas ya migrados se aplica solo `1797724800_altas_admin.js` si el límite aún es de dos. El VPS ya tiene el límite actualizado por API.

Next.js envía la actualización y su auditoría en una [operación por lotes de PocketBase](https://pocketbase.io/docs/api-records/). Si la secuencia global o la versión individual ya se usaron, se rechaza la operación completa. Ante un conflicto, volver a abrir la cuenta y revisar los cambios. No editar roles directamente desde el tablero de PocketBase. Una edición manual evitaría este control. Conservar `cambios_roles` íntegro. El portal funciona sin `pb_hooks`.

### Eliminación de usuarios

En **Administración**, buscá la cuenta y elegí **Eliminar usuario**. Revisá el nombre, el correo, los roles y la cantidad de resúmenes. Escribí el correo para habilitar **Eliminar definitivamente**. Si hay trabajos, también debés marcar la confirmación de eliminación de resúmenes y archivos. Para suspender el acceso y conservar los datos, usá **Editar roles**. Cada administrador puede eliminar otras cuentas, incluida la de otro administrador. No puede eliminar la propia.

La baja elimina la cuenta del portal, su perfil si existe y todos los resúmenes y archivos asociados. Los vínculos de acceso de esa cuenta se eliminan en PocketBase. La cuenta externa de Google sigue existiendo y se puede volver a registrar como una cuenta nueva. El panel no permite deshacer la baja. Las copias de seguridad anteriores conservan sus datos hasta que se retiren.

La operación usa la misma secuencia transaccional que los cambios de roles. La vista privada `impacto_bajas` permite comprobar la cantidad de entregas sin dar acceso a los documentos. PocketBase vuelve a comprobar la versión y la cantidad en el momento de eliminar. Si cambian, revisá la cuenta otra vez. El evento `baja` y el historial anterior se conservan en `cambios_roles` por identificador, sin copiar nombres ni correos. No eliminar usuarios o perfiles directamente desde el tablero de PocketBase. Las relaciones en cascada también se aplican allí y se omitirían las confirmaciones del portal.

Antes de publicar esta versión, respaldar PocketBase. Para instalaciones con las migraciones previas aplicadas, ejecutar solo `1797811200_bajas.js`. En instalaciones gestionadas mediante API, la alternativa es `migrarBajas(pb, clave)` de `scripts/bajas-pocketbase.mjs`, con el cliente administrativo local y la clave del portal. Usar un solo método. La migración por API suspende las escrituras de auditoría mientras convierte la relación a texto y comprueba el historial antes de retirar la relación original. Verificar el inventario, los recuentos y la configuración del proveedor después del cambio. No se necesitan variables adicionales en Dokploy.

El 19/12/2026 se aplicó la migración de bajas al VPS de JATRAMI por API con el respaldo previo `jatrami-antes-panel-bajas-20261219132324.zip`. Se verificaron el inventario y los registros de la cuenta administradora, el perfil y la auditoría. No volver a ejecutar esa migración en el VPS.

### Invitaciones

La persona puede ingresar con Google usando el mismo correo. Si se marca **Enviar invitación por correo**, después de crear la cuenta el portal solicita a PocketBase un enlace para elegir contraseña. El administrador no recibe contraseñas ni enlaces. El directorio permite solicitar otro envío a una cuenta sin verificar. Esperar al menos dos minutos entre solicitudes para una misma cuenta. Una solicitud aceptada por PocketBase no garantiza la entrega del correo.

Configurar el remitente y SMTP en PocketBase, probar el envío y comprobar que **Application URL** coincida con el origen público de Next.js sin barra final. La colección `users` en producción usa la plantilla en español de `scripts/plantilla-acceso.mjs` para invitaciones y restablecimientos. En instalaciones nuevas, configurar esa plantilla en `users`. Su enlace apunta a `{APP_URL}/portal/clave#{TOKEN}`. Desplegar el portal con esa ruta antes de enviar invitaciones. La vigencia en producción es de 30 minutos.

### Registro e ingreso con Google

**Incidencia de PocketBase 0.36.5.** La lectura administrativa del detalle de una colección de autenticación puede vaciar el secreto OAuth de su caché. Se reprodujo con un proveedor local y una clave ficticia. Usar el listado de colecciones y filtrar en memoria para verificar el esquema. El inventario de este proyecto y el MCP usan ese listado. La [versión 0.36.8](https://github.com/pocketbase/pocketbase/releases/tag/v0.36.8) incluye la corrección del [problema 7599](https://github.com/pocketbase/pocketbase/issues/7599).

Si Google devuelve `client_secret is missing` después de esa consulta, revisar los registros y recargar la configuración persistida antes de considerar una rotación. En la prueba local, reiniciar PocketBase restauró el acceso con el mismo secreto. En esta instalación también se puede guardar la vista `impacto_bajas` sin cambios para recargar la caché. Confirmar la recuperación mediante un nuevo acceso con Google y un registro exitoso de `users/auth-with-oauth2`. Una sesión renovada y la presencia del proveedor en el listado no prueban el intercambio del código. Mantener el secreto en PocketBase y probar la actualización del servidor en una copia antes de desplegarla.

En la colección de autenticación `users`, habilitar Google con su Client ID y Client secret y asociar el campo OAuth2 `name` a `name`. Mantener habilitado el ingreso por contraseña. Las credenciales del cliente de Google se guardan solo en PocketBase. En Google Cloud la URI autorizada para JATRAMI es `https://pb-jatrami2027.epixum.com/api/oauth2-redirect`.

Cuando Next.js se conecta a PocketBase por una URL interna, definir además `POCKETBASE_PUBLIC_URL=https://pb-jatrami2027.epixum.com` en Dokploy. Si `POCKETBASE_URL` ya tiene ese valor, alcanza con la configuración actual. El navegador necesita acceso a `/api/realtime` (GET y POST, con eventos SSE sin búfer y CORS para el sitio) y Google vuelve a `/api/oauth2-redirect`. El intercambio del código y el acceso a los registros se realizan desde Next.js.

El botón **Continuar con Google** abre una ventana y usa el [flujo OAuth2 de PocketBase](https://pocketbase.io/docs/authentication/). El servidor conserva el verificador PKCE en una cookie HttpOnly de cinco minutos. Al terminar solo emite la cookie de sesión habitual. Para interrumpir un intento usar **Cancelar acceso con Google**. PocketBase gestiona las vinculaciones por correo verificado. Si una cuenta previamente creada con contraseña sigue sin verificar, PocketBase puede invalidar esa contraseña al asociar la identidad de Google.

### MCP local de Codex

El servidor `pocketbase-jatrami2027` está configurado en `.codex/config.toml` para este proyecto. Utiliza Node 24 y el SDK de MCP instalado por `npm ci`. En otro equipo, configurar el transporte stdio con `node` y la ruta absoluta a `scripts/mcp-pocketbase.mjs` como único argumento. Solo admite el dominio de JATRAMI. Lee `POCKETBASE_URL`, `PB_SUPERUSER_EMAIL`, `PB_SUPERUSER_PASSWORD` y `PB_PORTAL_KEY` desde `.env.local`. Las dos variables de superusuario son exclusivas de la administración local y deben quedar fuera de Dokploy.

Las herramientas habituales son `health`, `whoami`, `verificar_colecciones` y `totales`. La última devuelve únicamente cantidades. La conexión usa permisos de superusuario internamente, por lo que se debe ejecutar solo desde un equipo de confianza. El servidor es de solo lectura. Los totales de `users` e `investigadores` representan cuentas y perfiles respectivamente. Una colección ausente se informa con un total nulo.

## Corte de la autenticación

1. Verificar la versión en el panel o con `pocketbase --version` en el VPS. Registrar el número observado en la variable local `PB_VERSION` y ejecutar `node scripts/operaciones.mjs` desde el equipo de administración. El comando sin parámetros solo consulta. Lee las credenciales de `.env.local`, limita el destino a JATRAMI y devuelve totales y diferencias sin registros ni claves. Se ensayaron 0.36.5, 0.40.6 y 0.43.3. Otra versión requiere un ensayo previo. La presencia de Google no demuestra que el secreto sea correcto.
2. Preparar un despliegue coordinado. Mantener en espera cualquier publicación automática. Bloquear temporalmente las rutas privadas y las escrituras en el proxy, con acceso reservado al equipo que hará las pruebas. `RECEPCION=suspendida` por sí sola solo frena los envíos. Mantener la portada y la circular disponibles. Repetir el inventario con el tráfico detenido.
3. Guardar las versiones anteriores del portal, las reglas del proxy, las variables y la configuración del proveedor de manera segura. Detener PocketBase. Copiar íntegramente `pb_data` y el almacenamiento externo de documentos si corresponde. Probar el arranque de una copia aislada con la versión previa y comprobar resultados antes del corte.
4. Para una instancia con el esquema inicial creado por API, preparar una carpeta temporal con `1797552000_roles.js`, `1797638400_areas.js` y `1797724800_altas_admin.js`. Exponer `PB_PORTAL_KEY` al proceso y ejecutar `pocketbase migrate up --dir=<datos> --migrationsDir=<carpeta-incremental> --automigrate=false` desde la instalación correcta. Evitar que el arranque posterior encuentre la migración inicial pendiente. Eliminar la variable temporal del proceso de migración al concluir. Comprobar que los lotes admiten al menos tres solicitudes y un cuerpo de al menos 32 KiB. Limitar el acceso a `/api/batch` al servidor privado.
5. La ruta automática requiere las colecciones vacías. Si aparecen datos, detenerse y conciliar en otra copia. Solo se admite una correspondencia revisada para cuentas locales anteriores con `users` vacío y sin identidades externas. En la copia, `JATRAMI_MAPA_VERIFICADO` recibe un objeto JSON de identificadores antiguos a identificadores nuevos únicos de 15 caracteres alfanuméricos minúsculos. El identificador del perfil conserva el de la cuenta anterior. Verificar ingreso, comprobantes y archivos byte por byte. La antigua colección queda bloqueada como `investigadores_legacy` cuando contiene datos. Mantener esa copia restringida. Una identidad OAuth previa, una cuenta ya existente en `users` o una referencia adicional requiere conciliación específica antes de continuar.
6. Arrancar PocketBase, configurar Google en `users` y desplegar la versión compatible de Next.js. Volver a ejecutar el inventario. Exigir `anterior=false`, `lotes=true`, `googleUsers=true` y ninguna diferencia. Comprobar desde Internet que las rutas de colecciones, lotes y archivos privados están aisladas. Permitir solo el retorno OAuth y el canal de tiempo real necesarios para el navegador. Restringir el tablero y el acceso administrativo por una vía independiente.
7. Registrar la cuenta designada mediante Google, cerrar sesión y reingresar. Confirmar un único identificador de cuenta y un perfil tras abrir Mis resúmenes. Verificar también la contraseña con otra cuenta autorizada. Para la primera designación, verificar la identidad y el ID en `users`. Ejecutar una sola vez en el equipo de administración `node scripts/operaciones.mjs --primer-administrador <id-verificado>`. El comando exige una cuenta verificada, ausencia de administradores y auditoría vacía. Registra el actor técnico sin convertir la cuenta en superusuario.
8. Desde otra sesión comprobar concesión, revocación, privacidad y rechazo de tokens antiguos. Comprobar que cerrar y volver a abrir sesión no repone permisos. Restituir la programación de recepción y el tráfico solo si pasan los controles.

### Variante por API para el VPS de JATRAMI

El panel de producción informa PocketBase 0.36.5. El 18/12/2026 pasaron las 14 pruebas con esa versión y se ensayó la actualización por API en una restauración local del respaldo del VPS. Esta variante solo sirve para el esquema inicial vacío, sin identidades externas ni relaciones adicionales. Sustituye el paso de ejecutar la migración incremental en el servidor. Una vez aplicada por API, no montar las migraciones históricas en esa instancia.

1. Crear una copia nativa previa, comprobar la integridad de la base y arrancarla aislada. Ensayar primero en esa copia. Confirmar que el inventario y las reglas de origen coinciden con el modelo anterior.
2. Bloquear las altas, la autenticación y las escrituras en las colecciones de origen, repetir el recuento y conservar el respaldo del corte. Aplicar únicamente cambios de esquema a `users` que preserven la configuración OAuth del operador.
3. Mantener la colección anterior cerrada y sin métodos de acceso como `investigadores_legacy`. Crear el perfil y el historial con las reglas bloqueadas. En `resumenes` vacío, retirar el índice y la relación antigua, recrear el campo con el destino nuevo y restituir el índice compuesto. Habilitar lotes de tres operaciones y contrastar las cuatro colecciones con `scripts/esquema-pocketbase.mjs`.
4. Comprobar nuevamente que no hubo altas. Publicar la versión compatible y aplicar las reglas finales dejando la autenticación de `users` para el final. Verificar el inventario y completar las pruebas del corte. La API aplica varios pasos separados. Si falla alguno, mantener las escrituras cerradas hasta conciliar el estado con el respaldo.

### Reversión

Si el corte falla, mantener suspendidas las escrituras y guardar otra copia completa del estado posterior antes de restaurar nada. Arrancar el respaldo anterior en una ruta independiente, junto con su portal y configuración anteriores. Comparar usuarios, roles, perfiles y entregas en ambas copias. Si existen cambios posteriores, conciliar en una tercera copia y comprobar identificadores, comprobantes y archivos antes de dirigir tráfico. Si no es posible conciliar, mantener el portal privado suspendido y preservar ambas copias. Evitar una reversión automática destructiva. La prueba `tests/migracion.test.mjs` reproduce la separación de copias y comprueba que se conserva una modificación posterior al respaldo.

## Calendario y continuidad

La apertura prevista es el 21/12/2026 a las 00:00. El cierre confirmado incluye todo el 15/03/2027 y excluye el 16/03/2027 desde las 00:00 de Catamarca (UTC−03). Usar los instantes de `.env.example`. Con `RECEPCION=abierta` el servidor aplica ambos límites. La falta de parámetros impide abrir. Usar `RECEPCION=suspendida` para detener entregas. Reiniciar el servicio tras cambiar las variables.

Ante un incidente, suspender altas de trabajos y mantener la consulta de comprobantes. Restaurar en una instancia aislada desde una copia consistente de todo `pb_data` realizada con el servicio detenido. Comparar identificadores y archivos antes de redirigir tráfico. Para revertir el sitio usar una versión que conserve la recepción exclusiva desde la aplicación. Nunca eliminar las colecciones con trabajos ni ofrecer recepción por correo.

## Pruebas

Con Node 24 y Google Chrome instalado, definir `PB_BIN` como ruta absoluta al ejecutable oficial de prueba. Ejecutar `npm run build` y luego `npm test`. Las pruebas arrancan sus propios procesos en loopback y crean datos sintéticos en carpetas temporales, sin usar la instancia configurada para el sitio.

La prueba de navegador utiliza una ventana de recepción sintética para poder ejecutar el recorrido fuera de las fechas oficiales. La prueba de plazos verifica los límites reales. Las pruebas de publicación levantan un proxy HTTP local delante de Next.js. No cambian Dokploy ni prueban las reglas de red del VPS.

### Validación local del 18 de diciembre de 2026

Con Node 24 y PocketBase 0.40.6 sin hooks pasaron `npm run build`, `npm run lint` y las 14 pruebas de `npm test`. Se ensayaron la instalación nueva y la actualización de una instancia creada por API, el bloqueo ante datos sin conciliar y la restauración aislada conservando las escrituras posteriores. Chrome comprobó los perfiles, el panel a 390 y 1366 píxeles y las ocho combinaciones de roles. Se probaron la protección del último administrador, fallos de auditoría, concurrencia, reintentos, plazos y ambos formatos al límite de 10 MiB.

El proveedor Google de esta suite es simulado. La prueba de producción del 17 de diciembre con el esquema anterior falló al intercambiar el código por falta del secreto del cliente. El inventario de solo lectura del 18 de diciembre encontró las colecciones vacías, Google en `investigadores` y los lotes desactivados. Quedan pendientes la confirmación de versión del VPS, el corte y las comprobaciones reales sobre `users`.

### Verificación de Google del 17 de diciembre de 2026

Pasaron la compilación, el lint y las diez pruebas. En Chrome con PocketBase 0.40.6 local y Google simulado se comprobó el alta, la cancelación, el reingreso y la vinculación por correo sin duplicar investigadores. En una prueba aparte, el portal local se conectó al PocketBase del VPS y llegó a la pantalla de acceso real de Google. Se canceló antes de ingresar credenciales.

### Verificación local del 16 de diciembre de 2026

Con Node 24.14.0 y PocketBase 0.40.6, la instalación limpia, la compilación de producción y el lint terminaron correctamente. Las nueve pruebas de `npm test` pasaron. Chrome completó el registro, la presentación de PDF y DOCX, la consulta posterior y la descarga a 1366 y 390 píxeles de ancho. Se verificaron los archivos byte por byte y se recuperaron los comprobantes tras restaurar una copia en otra carpeta. El proxy local admitió un documento de 10 MiB y rechazó un cuerpo superior a 11 MiB.

En el VPS se verificó la identidad administrativa y se creó el respaldo previo `jatrami-antes-de-colecciones-20261216.zip`. El MCP creó y verificó `investigadores` y `resumenes`, ambas sin registros. Queda pendiente confirmar la versión remota, aislar la API y comprobar el despliegue de Next.js antes de abrir la recepción.
