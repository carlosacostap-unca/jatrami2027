## Purpose

Permitir que cada persona use una sola cuenta de JATRAMI para todas sus funciones y conserve su identidad al volver a ingresar.

## ADDED Requirements

### Requirement: Registro público e identidad única

El portal SHALL autenticar exclusivamente en `users`, admitir correo y contraseña o Google y asignar solo `investigador` en cada alta pública, independientemente del orden de registro.

#### Scenario: Registro con contraseña
- **WHEN** una persona proporciona nombre, correo disponible y contraseña válida con confirmación coincidente
- **THEN** puede ingresar con esas credenciales y dispone únicamente del rol investigador

#### Scenario: Primer registro con Google
- **WHEN** Google confirma una identidad nueva con correo verificado y nombre
- **THEN** se crea una sola cuenta con rol investigador y se inicia la sesión sin exigir contraseña local

#### Scenario: Correo repetido
- **WHEN** se intenta registrar con contraseña un correo ya registrado, incluso con otra combinación de mayúsculas
- **THEN** el portal ofrece ingresar sin duplicar la cuenta ni cambiar sus credenciales o roles

#### Scenario: Intento de asignarse privilegios
- **WHEN** se agregan roles, una identidad ajena o el estado de verificación a una solicitud pública de alta
- **THEN** el solicitante no puede fijar esos atributos ni obtener privilegios por esa vía

### Requirement: Continuidad de la identidad

El sistema SHALL conservar el identificador, los perfiles y los roles de la cuenta al repetir el ingreso o vincular una identidad de Google verificada. Una dirección escrita por el solicitante no acredita su titularidad.

#### Scenario: Ingreso repetido o cambio de método
- **WHEN** la misma persona vuelve a ingresar con Google o usa Google por primera vez con el correo verificado de su cuenta existente
- **THEN** accede a la misma cuenta y sus trabajos, sin duplicar el perfil ni restablecer roles revocados

#### Scenario: Retorno no válido
- **WHEN** se cancela Google, vence el intento, falta la verificación del correo o falla el intercambio del código
- **THEN** el intento no crea ni vincula cuentas, no entrega una sesión nueva y permite reintentar o ingresar con contraseña

### Requirement: Sesión privada y transición

El portal SHALL aceptar solo sesiones vigentes de `users` y mantener disponible la información pública cuando la autenticación falle.

#### Scenario: Sesión antigua, cerrada o vencida
- **WHEN** se solicita una ruta privada después de salir, al vencer la sesión o con una sesión de la antigua colección de autenticación
- **THEN** se exige un nuevo ingreso sin mostrar datos privados ni permitir operaciones con la identidad anterior

#### Scenario: Servicio no disponible
- **WHEN** no es posible verificar la cuenta
- **THEN** se deniega la operación privada y se mantienen accesibles la portada, la circular y el calendario
