## Purpose

Mantener los datos académicos separados de las credenciales y preservar la titularidad y privacidad de los trabajos de cada investigador.

## ADDED Requirements

### Requirement: Perfil académico único

El sistema SHALL asociar como máximo un perfil de investigador a cada cuenta y permitir al investigador consultar y editar sus propios datos de institución, país y ORCID. Los tres campos son opcionales.

#### Scenario: Perfil sin datos académicos
- **WHEN** un investigador deja vacíos los tres campos y presenta un resumen válido durante la convocatoria
- **THEN** puede completar el envío y obtener el comprobante sin pasos adicionales de perfil

#### Scenario: Modificación de perfil
- **WHEN** una persona actualiza sus datos académicos
- **THEN** conserva la identidad, los roles y los datos de autoría de todas sus presentaciones anteriores

#### Scenario: Reintentos concurrentes
- **WHEN** dos solicitudes intentan preparar el perfil de la misma cuenta
- **THEN** ambas pueden recuperar el mismo perfil sin duplicarlo ni transferirlo a otra cuenta

#### Scenario: Perfil ajeno
- **WHEN** se intenta leer o actualizar otro perfil o modificar el titular del propio
- **THEN** se rechaza el acceso sin divulgar datos ni alterar relaciones

### Requirement: Titularidad y acceso a las entregas

El portal SHALL exigir el rol investigador vigente y la titularidad del perfil para presentar, listar, consultar y descargar trabajos. Las entregas confirmadas conservan sus documentos y comprobantes al cambiar el método de ingreso o los roles.

#### Scenario: Suplantación de titular
- **WHEN** se intenta enviar con un perfil ajeno o acceder por enlace directo a un documento ajeno
- **THEN** se impide la operación sin revelar información del trabajo

#### Scenario: Revocación y restitución
- **WHEN** se retira el rol investigador y luego se restituye a la misma cuenta
- **THEN** mientras dura la revocación se deniegan las operaciones del investigador y al restituirlo se recuperan el mismo perfil, historial y archivos

#### Scenario: Continuidad después del cierre
- **WHEN** un investigador vuelve a ingresar después del cierre y consulta una entrega o repite el mismo intento confirmado
- **THEN** obtiene el comprobante original y puede descargar su archivo sin generar otra entrega ni habilitar envíos nuevos
