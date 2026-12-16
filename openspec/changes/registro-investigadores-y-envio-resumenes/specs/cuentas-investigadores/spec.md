## Purpose

Permitir que cada investigador tenga una cuenta personal para acceder a sus presentaciones sin exponer su información a otros participantes.

## ADDED Requirements

### Requirement: Registro individual

El portal SHALL permitir el registro con nombre completo, correo único y contraseña confirmada. El registro solo otorga permisos de investigador.

#### Scenario: Alta válida
- **WHEN** una persona proporciona su nombre, un correo válido disponible y una contraseña válida con confirmación coincidente
- **THEN** se crea una cuenta de investigador y se ofrece iniciar sesión

#### Scenario: Formulario inválido
- **WHEN** falta el nombre, el correo es inválido o las contraseñas difieren
- **THEN** el formulario indica qué corregir y no crea la cuenta

#### Scenario: Correo repetido
- **WHEN** se intenta registrar un correo que ya tiene una cuenta
- **THEN** la cuenta existente permanece intacta, se impide un segundo registro y se ofrece la opción de ingresar

### Requirement: Acceso personal

El portal SHALL autenticar mediante correo y contraseña y proteger la identidad y el espacio personal de cada investigador.

#### Scenario: Ingreso válido
- **WHEN** el investigador ingresa con credenciales correctas
- **THEN** accede a «Mis resúmenes» y puede iniciar una presentación si la convocatoria está abierta

#### Scenario: Credenciales inválidas
- **WHEN** se usa una contraseña equivocada o un correo inexistente
- **THEN** se informa un error de acceso sin distinguir entre ambos casos y se deniega la sesión

#### Scenario: Consulta de otra cuenta
- **WHEN** un investigador solicita la lista de cuentas o los datos de otra persona
- **THEN** no recibe los datos de otros investigadores ni puede modificarlos

### Requirement: Fin de sesión y disponibilidad

El portal SHALL impedir el acceso privado sin sesión vigente y mantener disponible la información pública.

#### Scenario: Salida o vencimiento
- **WHEN** se cierra la sesión o vence y se intenta abrir una ruta privada desde el historial o un enlace directo
- **THEN** se solicita ingresar otra vez sin mostrar los datos anteriores ni admitir entregas

#### Scenario: Servicio temporalmente indisponible
- **WHEN** el servicio de cuentas no responde durante el ingreso
- **THEN** se informa que el servicio está temporalmente indisponible, se permite reintentar y siguen accesibles la portada, la circular y el calendario
