## Purpose

Permitir que la organización gestione los permisos de cada cuenta desde el portal y pueda reconstruir quién concedió o retiró cada rol.

## ADDED Requirements

### Requirement: Permisos acumulables

El sistema SHALL autorizar cada operación según los roles vigentes de la persona. Los únicos valores permitidos son `investigador`, `evaluador` y `administrador`. Ninguno incluye automáticamente los demás.

#### Scenario: Investigador y evaluador simultáneamente
- **WHEN** una persona tiene ambos roles
- **THEN** ve ambos en el portal y puede presentar sus trabajos como investigadora sin acceder a documentos de otras personas ni evaluarlos

#### Scenario: Cuenta exclusivamente evaluadora
- **WHEN** un evaluador sin otros roles inicia sesión
- **THEN** ve su rol y el aviso de que la evaluación todavía no está habilitada, sin formulario de envío ni listado de trabajos

#### Scenario: Cuenta exclusivamente administradora
- **WHEN** una persona tiene solo el rol administrador
- **THEN** puede gestionar roles sin recibir acceso a los resúmenes, a los secretos de autenticación ni a la administración técnica de PocketBase

#### Scenario: Cuenta sin roles
- **WHEN** se retira el último rol funcional de una cuenta que no es el último administrador
- **THEN** la persona puede ingresar, ver que carece de permisos y cerrar sesión, sin poder operar ni recuperar roles mediante un nuevo ingreso

### Requirement: Panel privado de roles

El portal SHALL permitir a los administradores buscar cuentas por nombre o correo, ver los roles vigentes y confirmar una asignación o revocación mostrando la cuenta y los roles anteriores y propuestos.

#### Scenario: Cambio confirmado
- **WHEN** un administrador confirma un conjunto válido de roles para una cuenta
- **THEN** el panel refleja los roles guardados y desde la siguiente solicitud se aplican incluso a sesiones abiertas

#### Scenario: Cancelación o selección inválida
- **WHEN** se cancela la confirmación o se intenta guardar un rol desconocido
- **THEN** se conserva la asignación anterior y, si la selección es inválida, se informa el motivo

#### Scenario: Acceso indebido
- **WHEN** alguien sin rol administrador intenta buscar usuarios o editar roles desde el portal, la API, su perfil o directamente en PocketBase
- **THEN** no obtiene el directorio ni cambia permisos propios o ajenos

#### Scenario: Edición desactualizada
- **WHEN** dos administradores editan la misma cuenta y el primero ya confirmó sus cambios
- **THEN** la segunda confirmación informa el conflicto y exige revisar los roles vigentes antes de guardar

### Requirement: Continuidad administrativa y registro de cambios

El sistema SHALL reservar el alta del primer administrador a una operación controlada sobre una cuenta verificada, impedir la pérdida del último administrador y registrar cada modificación efectiva junto con su autor, destinatario, fecha y roles anteriores y nuevos.

#### Scenario: Primer administrador
- **WHEN** todavía no existe un administrador del portal
- **THEN** el primer registro público sigue siendo investigador y solo la designación explícita de una cuenta verificada habilita el panel

#### Scenario: Último administrador
- **WHEN** se intenta retirar el último permiso de administración, incluso por revocaciones concurrentes
- **THEN** se rechaza el cambio que dejaría al portal sin administrador y se explica el motivo

#### Scenario: Trazabilidad
- **WHEN** se confirma un cambio de roles
- **THEN** queda un único registro persistente del cambio sin credenciales y si el registro falla se conservan los permisos anteriores
