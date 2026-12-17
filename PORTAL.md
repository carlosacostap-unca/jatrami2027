# Portal de investigadores de JATRAMI 2027

El sitio usa Node 24 y el SDK de PocketBase desde Next.js. La versión de referencia para las [migraciones de PocketBase](https://pocketbase.io/docs/js-migrations/) es 0.40.6. Confirmar la versión del VPS antes de aplicarlas. El dominio público informado es `https://pb-jatrami2027.epixum.com`. Su endpoint de salud no acredita el aislamiento de las colecciones.

## Configuración

1. **El VPS de JATRAMI ya tiene las dos colecciones.** Se crearon por API mediante el MCP. No volver a ejecutar ni montar la migración inicial en ese servidor. Solo para una instancia nueva, preparar almacenamiento persistente para `pb_data`, respaldar base y archivos y generar una clave aleatoria de 32 bytes en hexadecimal. Definirla como `PB_PORTAL_KEY` tanto en el proceso de migración como en Next.js. Montar `pb_migrations` junto al ejecutable y ejecutar `pocketbase migrate up` con la instancia detenida. En desarrollo usar `pocketbase serve --http=127.0.0.1:8090`.
2. Mantener PocketBase en la red interna de Dokploy y permitir el acceso a su API de datos solo desde Next.js. Restringir por separado el panel administrativo y bloquear rutas públicas alternativas a la API. El calendario y la validación de documentos se controlan en Next.js. Las reglas de PocketBase por sí solas no sustituyen este aislamiento.
3. Copiar `.env.example` a `.env.local` para desarrollo. En Dokploy configurar las mismas variables de servidor. Usar en `POCKETBASE_URL` la dirección **privada** real del servicio (ejemplo `http://pocketbase:8090`) y en `APP_ORIGIN` el origen HTTPS exacto del sitio. No usar claves de administrador ni variables NEXT_PUBLIC. Sin conexión configurada el sitio público permanece accesible.
4. Ejecutar `npm ci`, `npm run build` y `npm start`. Mantener `RECEPCION=pendiente` hasta comprobar registro, reglas, red privada, restauración y descarga. Ajustar el proxy a 11 MiB de cuerpo total. El archivo puede ocupar como máximo **10 MiB** (10 485 760 bytes), en PDF o DOCX. El margen restante es para los campos y delimitadores del formulario.

### Acceso del portal

Para el VPS actual, copiar el valor de `PB_PORTAL_KEY` de `.env.local` a los secretos del servidor Next.js en Dokploy. No copiar el archivo completo. Las reglas de creación de ambas colecciones verifican la cabecera `X-Jatrami-Portal`, que Next.js añade únicamente a las altas. Las entregas además requieren una sesión del investigador propietario. Si se rota la clave, actualizar ambas reglas y el secreto del servidor en la misma intervención. Tratar los respaldos y las exportaciones del esquema como confidenciales porque las reglas contienen la clave.

### Registro e ingreso con Google

En la colección de autenticación `investigadores`, habilitar Google y asociar el campo OAuth2 `name` a `nombre`. Mantener habilitado el ingreso por contraseña. Las credenciales del cliente de Google se guardan solo en PocketBase. En Google Cloud la URI autorizada para JATRAMI es `https://pb-jatrami2027.epixum.com/api/oauth2-redirect`.

Cuando Next.js se conecta a PocketBase por una URL interna, definir además `POCKETBASE_PUBLIC_URL=https://pb-jatrami2027.epixum.com` en Dokploy. Si `POCKETBASE_URL` ya tiene ese valor, alcanza con la configuración actual. El navegador necesita acceso a `/api/realtime` (GET y POST, con eventos SSE sin búfer y CORS para el sitio) y Google vuelve a `/api/oauth2-redirect`. El intercambio del código y el acceso a los registros se realizan desde Next.js.

El botón **Continuar con Google** abre una ventana y usa el [flujo OAuth2 de PocketBase](https://pocketbase.io/docs/authentication/). El servidor conserva el verificador PKCE en una cookie HttpOnly de cinco minutos. Al terminar solo emite la cookie de sesión habitual. Para interrumpir un intento usar **Cancelar acceso con Google**. PocketBase gestiona las vinculaciones por correo verificado. Si una cuenta previamente creada con contraseña sigue sin verificar, PocketBase puede invalidar esa contraseña al asociar la identidad de Google.

### MCP local de Codex

El servidor `pocketbase-jatrami2027` está configurado en `.codex/config.toml` para este proyecto. Utiliza Node 24 y el SDK de MCP instalado por `npm ci`. En otro equipo, configurar el transporte stdio con `node` y la ruta absoluta a `scripts/mcp-pocketbase.mjs` como único argumento. Solo admite el dominio de JATRAMI. Lee `POCKETBASE_URL`, `PB_SUPERUSER_EMAIL`, `PB_SUPERUSER_PASSWORD` y `PB_PORTAL_KEY` desde `.env.local`. Las dos variables de superusuario son exclusivas de la administración local y deben quedar fuera de Dokploy.

Las herramientas habituales son `health`, `whoami`, `verificar_colecciones` y `totales`. La última devuelve únicamente cantidades. La conexión usa permisos de superusuario internamente, por lo que se debe ejecutar solo desde un equipo de confianza. El modo administrativo temporal `--configurar` agrega `configurar_colecciones` para crear colecciones faltantes tras un respaldo. Nunca modifica las existentes. No habilitar ese modo en la configuración diaria.

## Calendario y continuidad

La apertura prevista es el 21/12/2026 a las 00:00. El cierre confirmado incluye todo el 15/03/2027 y excluye el 16/03/2027 desde las 00:00 de Catamarca (UTC−03). Usar los instantes de `.env.example`. Con `RECEPCION=abierta` el servidor aplica ambos límites. La falta de parámetros impide abrir. Usar `RECEPCION=suspendida` para detener entregas. Reiniciar el servicio tras cambiar las variables.

Ante un incidente, suspender altas de trabajos y mantener la consulta de comprobantes. Restaurar en una instancia aislada desde una copia consistente de todo `pb_data` realizada con el servicio detenido. Comparar identificadores y archivos antes de redirigir tráfico. Para revertir el sitio usar una versión que conserve la recepción exclusiva desde la aplicación. Nunca eliminar las colecciones con trabajos ni ofrecer recepción por correo.

## Pruebas

Con Node 24 y Google Chrome instalado, definir `PB_BIN` como ruta absoluta al ejecutable oficial de prueba. Ejecutar `npm run build` y luego `npm test`. Las pruebas arrancan sus propios procesos en loopback y crean datos sintéticos en carpetas temporales, sin usar la instancia configurada para el sitio.

La prueba de navegador utiliza una ventana de recepción sintética para poder ejecutar el recorrido fuera de las fechas oficiales. La prueba de plazos verifica los límites reales. Las pruebas de publicación levantan un proxy HTTP local delante de Next.js. No cambian Dokploy ni prueban las reglas de red del VPS.

### Verificación de Google del 17 de diciembre de 2026

Pasaron la compilación, el lint y las diez pruebas. En Chrome con PocketBase 0.40.6 local y Google simulado se comprobó el alta, la cancelación, el reingreso y la vinculación por correo sin duplicar investigadores. En una prueba aparte, el portal local se conectó al PocketBase del VPS y llegó a la pantalla de acceso real de Google. Se canceló antes de ingresar credenciales.

### Verificación local del 16 de diciembre de 2026

Con Node 24.14.0 y PocketBase 0.40.6, la instalación limpia, la compilación de producción y el lint terminaron correctamente. Las nueve pruebas de `npm test` pasaron. Chrome completó el registro, la presentación de PDF y DOCX, la consulta posterior y la descarga a 1366 y 390 píxeles de ancho. Se verificaron los archivos byte por byte y se recuperaron los comprobantes tras restaurar una copia en otra carpeta. El proxy local admitió un documento de 10 MiB y rechazó un cuerpo superior a 11 MiB.

En el VPS se verificó la identidad administrativa y se creó el respaldo previo `jatrami-antes-de-colecciones-20261216.zip`. El MCP creó y verificó `investigadores` y `resumenes`, ambas sin registros. Queda pendiente confirmar la versión remota, aislar la API y comprobar el despliegue de Next.js antes de abrir la recepción.
