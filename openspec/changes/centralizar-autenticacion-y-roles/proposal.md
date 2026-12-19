## Why

Hoy el portal identifica a cada persona por su cuenta de investigador. Antes de incorporar evaluadores y administradores conviene que una misma persona pueda ejercer varias funciones con un único ingreso y conservar sus trabajos cuando cambien sus permisos.

## What Changes

- **BREAKING** Centralizar registro, ingreso por contraseña y Google, renovación y cierre de sesión en `users`. Las sesiones anteriores al cambio requerirán volver a ingresar.
- **BREAKING** Separar el perfil `investigadores` de las credenciales y vincularlo a una sola cuenta. Mantener la titularidad de las entregas. Solicitar únicamente el nombre completo en «Mi perfil» para los tres roles.
- Asignar exclusivamente `investigador` en el registro público. Permitir combinar los roles `investigador`, `evaluador` y `administrador` sin crear otras cuentas.
- Incorporar un panel privado para buscar usuarios, asignar y revocar roles con confirmación y registrar los cambios. Proteger al último administrador y aplicar cada revocación desde la siguiente solicitud.
- Limitar a los administradores del portal a la gestión de roles en esta etapa. Reservar la asignación de trabajos, la revisión científica y los dictámenes para otro cambio. Ser evaluador por sí solo no habilita la lectura de documentos.

## Capabilities

### New Capabilities

- `identidad-portal` — Cuenta única en PocketBase, acceso por correo o Google y transición segura de las sesiones.
- `gestion-roles` — Permisos acumulables, panel de administración, revocación y registro de cambios.
- `perfiles-investigadores` — Perfil académico individual y acceso a los resúmenes propios mediante su vínculo con la cuenta.

### Modified Capabilities

## Impact

Afecta a `/portal`, las rutas de registro, sesión, perfiles, administración y resúmenes de Next.js, las reglas y migraciones de PocketBase, el verificador de esquema, el MCP y las pruebas. Requiere coordinar el proveedor Google en `users`, el primer administrador y el despliegue del servidor con el del portal.

El catálogo publicado de OpenSpec está vacío. El cambio previo `registro-investigadores-y-envio-resumenes` sigue sin archivar. Se conservan sus garantías de registro, privacidad y recepción, pero se sustituye la decisión de su diseño de autenticar contra `investigadores`. El calendario, los formatos y el límite por archivo se mantienen.
