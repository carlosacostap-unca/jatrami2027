## Purpose

Recibir documentos de JATRAMI 2027 con datos de autoría, dejar constancia de cada entrega y permitir al investigador consultar sus propios trabajos.

## ADDED Requirements

### Requirement: Canal de presentación y calendario

El sitio SHALL indicar en la portada y la circular que la aplicación es el único canal de recepción. Los correos de los comités SHALL limitarse a consultas. El servidor SHALL admitir nuevas entregas solo a través del formulario autenticado, con la carga habilitada y dentro del intervalo confirmado en hora de Catamarca.

#### Scenario: Recepción pendiente o suspendida
- **WHEN** la carga todavía no está habilitada o se suspende temporalmente
- **THEN** se indica el estado, se rechazan las nuevas entregas incluso mediante acceso directo y se evita ofrecer el correo como alternativa

#### Scenario: Activación del portal
- **WHEN** se activa la recepción web con los plazos configurados
- **THEN** la portada y la circular dirigen a la aplicación para registrarse o ingresar y presentar el trabajo

#### Scenario: Documento recibido por correo
- **WHEN** alguien remite un documento a una dirección de consulta
- **THEN** ese mensaje no constituye una presentación y no genera un registro ni un comprobante de recepción

#### Scenario: Apertura y cierre
- **WHEN** un investigador con sesión vigente presenta un trabajo válido en el instante de apertura o después y antes del cierre
- **THEN** la entrega está permitida aunque el dispositivo use otra zona horaria

#### Scenario: Solicitud fuera de plazo
- **WHEN** llega una nueva entrega antes de la apertura o desde el instante de cierre, aunque el formulario ya estuviera abierto
- **THEN** se rechaza el envío sin crear una entrega y se indica el plazo aplicable en hora de Catamarca

### Requirement: Datos del trabajo y documento

El portal SHALL exigir un título, uno o más autores en orden de firma, una de las nueve áreas publicadas y exactamente un documento PDF o DOCX válido dentro del límite anunciado. El servidor SHALL validar los mismos criterios.

#### Scenario: Presentación en PDF
- **WHEN** se envían los datos completos y un PDF válido durante el período habilitado con sesión vigente
- **THEN** se guarda la entrega con el PDF y se respeta el orden de los autores

#### Scenario: Presentación en DOCX
- **WHEN** se envían los datos completos y un DOCX válido en las mismas condiciones
- **THEN** se guarda el documento Word original sin exigir un PDF adicional ni cuentas de los coautores

#### Scenario: Metadatos incompletos
- **WHEN** el título queda vacío al quitar espacios, falta un autor válido, hay nombres en blanco o el área no pertenece a la convocatoria
- **THEN** se indican los campos a corregir sin generar comprobante ni guardar una entrega parcial

#### Scenario: Archivo inválido
- **WHEN** falta el archivo, se adjunta más de uno, se supera el límite anunciado o el contenido no corresponde a la extensión PDF o DOCX
- **THEN** se informa la causa, se conservan los datos del formulario para corregirlos y no se registra el trabajo

### Requirement: Confirmación y reintentos

El sistema SHALL emitir un comprobante por entrega persistida con identificador, título, fecha y hora de Catamarca y estado «Recibido». La recepción no implica aceptación científica.

#### Scenario: Envío satisfactorio
- **WHEN** el sistema confirma que guardó los datos y el archivo
- **THEN** muestra el comprobante e incorpora la entrega a «Mis resúmenes»

#### Scenario: Doble clic o pérdida de respuesta
- **WHEN** se repite el mismo intento ya registrado, incluso después del cierre
- **THEN** se recupera el comprobante original sin duplicar la entrega

#### Scenario: Reintento con contenido cambiado
- **WHEN** se reutiliza el identificador de intento con otros datos o un documento distinto
- **THEN** se informa el conflicto y se conserva la entrega original sin reemplazarla

#### Scenario: Fallo durante la carga
- **WHEN** el servicio no puede confirmar la persistencia del documento
- **THEN** se informa que la recepción está sin confirmar y se permite verificarla o reintentar sin emitir un comprobante falso

### Requirement: Consulta privada de entregas

El sistema SHALL vincular cada trabajo a la cuenta autenticada y permitir a ese investigador listar, consultar y descargar sus entregas, incluso tras el cierre. Los investigadores no pueden modificar ni borrar entregas confirmadas.

#### Scenario: Historial propio
- **WHEN** un investigador que hizo dos entregas distintas vuelve a ingresar después del cierre
- **THEN** ve ambos trabajos con sus datos y comprobantes y puede descargar cada documento original

#### Scenario: Acceso cruzado
- **WHEN** un visitante o un investigador distinto intenta acceder al detalle, al comprobante o al archivo mediante enlace directo
- **THEN** se deniega el acceso sin revelar datos del trabajo

#### Scenario: Suplantación o modificación
- **WHEN** se intenta atribuir el envío a otra cuenta o alterar o eliminar un trabajo confirmado
- **THEN** la operación se rechaza y se conserva el historial previo
