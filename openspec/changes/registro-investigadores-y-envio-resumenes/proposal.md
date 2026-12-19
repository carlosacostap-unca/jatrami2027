## Why

JATRAMI 2027 recibirá los resúmenes exclusivamente a través de su aplicación. Cada investigador necesita poder subir el documento con los datos del trabajo y comprobar qué se recibió y cuándo.

## What Changes

- Registrar investigadores con nombre completo, correo y contraseña mediante PocketBase. Permitirles iniciar y cerrar sesión.
- Incorporar «Mis resúmenes» para presentar uno o varios trabajos y consultar los envíos propios después de volver a ingresar.
- Solicitar por trabajo un título, los autores en orden de firma, una de las nueve áreas de la convocatoria y un único archivo PDF o DOCX.
- Registrar cada entrega completa con identificador y fecha del servidor. Mostrar «Recibido» y permitir descargar el documento privado. La aceptación científica se comunica por separado.
- Actualizar automáticamente los avisos y botones de la página principal, la primera circular web y el portal de investigadores a medianoche de Catamarca, tanto al abrir como al cerrar la recepción. Quienes ya estén en esas páginas verán el cambio sin recargarlas.
- Reservar las direcciones de los comités para consultas. Los archivos enviados por correo no constituyen presentaciones válidas, incluso durante una interrupción del servicio.
- Dejar para otra etapa la evaluación, las correcciones, los trabajos completos y el panel del comité.

## Capabilities

### New Capabilities

- `cuentas-investigadores` — Registro, autenticación y aislamiento de sesiones.
- `recepcion-resumenes` — Presentación, comprobante, consulta y descarga de trabajos propios dentro de una convocatoria.

### Modified Capabilities

## Impact

Cambian la portada, la navegación y la circular de Next.js. Se suman páginas privadas, endpoints de servidor y el SDK de PocketBase. La instancia de JATRAMI en el VPS necesitará colecciones de cuentas y resúmenes, almacenamiento persistente de archivos protegidos, reglas de acceso y copias de seguridad. El sitio público seguirá disponible si falla la conexión al portal.

Se confirmó un máximo de 10 MiB por documento. La recepción abre el 21 de diciembre de 2026 a las 00:00 y cierra el 16 de marzo de 2027 a las 00:00, hora de Catamarca. Se incluye todo el 15 de marzo.
