## Context

La portada y la circular anuncian la recepción exclusiva por la aplicación. Ambas comparten las instrucciones de `app/jornadas.ts`, donde también figuran las nueve áreas y las fechas. La tabla marca el cierre el 15/03/2027, pero el documento original pide recibir los archivos antes del día 15. El proyecto todavía carece de autenticación, SDK de PocketBase, migraciones y pruebas del portal.

## Goals / Non-Goals

**Goals**

- Separar el sitio público del servicio de cuentas y entregas. Permitir que el organizador active el canal web sin depender de una sesión administrativa.
- Garantizar que un envío confirmado sea recuperable por su titular y que los reintentos conserven el mismo comprobante.

**Non-Goals**

- Quedan fuera los borradores persistentes, las cuentas para coautores por el solo hecho de firmar, la evaluación, la edición posterior y la automatización del correo del comité.

## Decisions

### 1. Next.js como intermediario

El navegador se comunica con rutas del mismo origen. Los Route Handlers de Next.js en Node 24 usan un cliente del SDK por solicitud y una URL privada de PocketBase configurada en el servidor. Se elige esta opción frente al acceso directo desde el navegador para centralizar validaciones, evitar exponer el token a JavaScript y poder controlar las cargas.

La API de escritura de PocketBase será accesible solo por la red privada del servicio o un proxy que restrinja su acceso a Next.js. Si la instancia del VPS está expuesta al público, se deberá restringir ese acceso antes de habilitar la recepción. El panel administrativo mantiene acceso separado. No se incorporan credenciales de superusuario a la aplicación.

### 2. Cuentas y sesiones

Crear la colección de autenticación `investigadores` con nombre completo y correo único. Usar la [autenticación por contraseña de PocketBase](https://pocketbase.io/docs/authentication/). El alta admite solo datos de registro y deja los privilegios bajo control del servidor. Bloquear listado, gestión, edición y borrado de cuentas y limitar la vista a la propia cuenta. Esta etapa propone acceso con contraseña sin un circuito de validación por SMTP.

Guardar únicamente el token en una cookie HttpOnly, Secure en HTTPS, SameSite=Lax y con caducidad acotada. Validar la sesión contra PocketBase en cada operación privada, comprobar el origen de las mutaciones y limpiar la cookie al cerrar sesión o ante un token inválido. Impedir el almacenamiento compartido de respuestas privadas. Una caída del servicio debe distinguirse de una sesión vencida.

### 3. Datos y autoría

Una colección `resumenes` almacena cada entrega completa.

| Campo | Regla |
| --- | --- |
| investigador | Relación obligatoria y única por registro con la cuenta de la sesión. Una cuenta puede tener varios registros. |
| titulo | Texto obligatorio tras eliminar espacios externos. |
| autores | Lista JSON ordenada de uno o más nombres completos. Preserva el orden de firma sin exigir cuentas a coautores. |
| area | Selección única entre las nueve áreas publicadas. Verificar la equivalencia con `app/jornadas.ts` en pruebas. |
| documento | Archivo obligatorio, protegido, máximo uno. Admitir PDF y DOCX. |
| claveEnvio | Identificador aleatorio de un intento lógico. Índice único compuesto con investigador. |
| id y created | Identificador del registro y fecha automática de recepción de PocketBase. |

Se conserva la autoría como lista en la entrega para que los cambios de perfil no alteren la firma. Usar las [reglas de PocketBase](https://pocketbase.io/docs/api-rules-and-filters/) para restringir listado y vista a la cuenta propietaria de la colección de investigadores. La creación requiere una sesión de esa colección y que la relación coincida con su identificador. Bloquear actualizaciones y borrados ordinarios. Las cuentas administrativas podrán recuperar los trabajos desde la instancia sin desarrollar un panel nuevo.

### 4. Carga y comprobante

Enviar metadatos y documento en una petición multipart. Validar tamaño durante la recepción, extensión, tipo y estructura real con un lector adecuado. Para DOCX verificar el paquete Office y su documento Word con límites de descompresión. Evitar confiar únicamente en el tipo declarado por el navegador. Proponer 10 MiB por archivo y ajustar los límites del proxy y PocketBase contemplando el tamaño del formulario.

Crear una sola entrega con el archivo. Mostrar el comprobante únicamente tras la persistencia. Ante pérdida de respuesta consultar la clave de envío del titular antes de reintentar, incluso si acaba de cerrar la convocatoria. Devolver el comprobante previo si coincide la entrega. Ante datos diferentes con la misma clave, indicar conflicto y permitir iniciar otra entrega. El índice resuelve intentos simultáneos. Cada entrega nueva recibe una clave independiente.

Descargar desde una ruta autenticada de Next.js que valide la propiedad y obtenga un [token temporal para el archivo protegido](https://pocketbase.io/docs/files-handling/#protected-files). Transmitir el contenido como adjunto privado sin exponer la URL con token. Evitar enlaces públicos permanentes.

### 5. Canal y plazos

La aplicación es el único punto de recepción. Mantener la carga deshabilitada hasta confirmar la apertura y el cierre. La portada y la circular deben distinguir la recepción pendiente, abierta, suspendida o cerrada. Al abrirse, ofrecer el acceso al formulario. Los correos de los comités se muestran solo para consultas.

Aplicar el intervalo desde la apertura inclusive hasta el instante de cierre exclusivo en el servidor, usando la zona `America/Argentina/Catamarca`. Alinear portada, circular y calendario. Si el Comité incluye todo el 15 de marzo, el cierre exclusivo será el 16 a las 00:00 locales. Si exige recepción anterior al 15, será el 15 a las 00:00. Evitar seleccionar una interpretación por defecto.

La página pública mantiene textos y enlaces de consulta sin depender de PocketBase. Una vez activado el portal, al cerrar la convocatoria se bloquean solo las altas de resúmenes. Se mantiene la consulta de entregas propias.

## Risks / Trade-offs

- Acceso directo al servicio → comprobar el aislamiento de la API y las reglas con dos cuentas antes de abrir la convocatoria.
- Documento inválido o demasiado grande → limitar la carga y validar en el servidor antes de persistir. Informar el motivo sin registrar contenido ni credenciales.
- Correo mal escrito o sin verificar → explicar que se usará como identificador de acceso. La titularidad del correo queda sin acreditar en esta propuesta.
- Pérdida de datos al actualizar el VPS → conservar la base y los archivos en almacenamiento persistente y verificar una restauración de prueba.

## Migration Plan

1. Confirmar la versión y conectividad de la instancia de JATRAMI. Preparar migraciones versionadas y probarlas con datos sintéticos en una instancia aislada.
2. Respaldar los datos existentes. Aplicar las migraciones y desplegar Next.js con la carga deshabilitada. Probar registro, envío, aislamiento y descarga en el entorno de prueba.
3. Confirmar el cierre y el tamaño permitido con el Comité. Publicar la configuración y verificar la información visible en las tres superficies públicas.
4. Ante un incidente, suspender las nuevas entregas, conservar los comprobantes y archivos e indicar que se reintente en la aplicación cuando se restablezca el servicio. Revertir solo a una versión que mantenga la recepción exclusiva por la aplicación y preservar las colecciones con entregas reales.
