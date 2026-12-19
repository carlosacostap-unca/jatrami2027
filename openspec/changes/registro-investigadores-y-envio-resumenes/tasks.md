## 1. Preparar la integración

- [x] 1.1 Documentar en el proyecto la versión de PocketBase, la URL privada, los parámetros de recepción y el límite de carga sin secretos. Comprobar que el sitio público arranca con la recepción web desactivada.
- [x] 1.2 Añadir el SDK y la infraestructura para pruebas aisladas. Verificar que `npm ci` funciona con Node 24 y que las pruebas usan una instancia descartable.
- [x] 1.3 Crear migraciones para investigadores y resúmenes con relación, archivo protegido e índice único por investigador e intento. Aplicarlas en una base vacía y comprobar los campos, el índice y las nueve opciones de área.
- [x] 1.4 Configurar las reglas de cuentas y entregas. Probar como visitante y con dos investigadores que solo el titular consulta su registro y sus archivos, y que ninguno puede editar o borrar entregas.

## 2. Registro y acceso

- [x] 2.1 Implementar el cliente por solicitud, validación de sesión, protección de origen y cookie segura. Comprobar el aislamiento con solicitudes concurrentes de usuarios distintos.
- [x] 2.2 Crear el registro con nombre, correo y contraseña confirmada. Probar alta válida, campos inválidos, correo repetido y rechazo de campos de privilegio.
- [x] 2.3 Implementar ingreso, cierre de sesión y protección de páginas privadas. Verificar credenciales erróneas, sesión vencida, navegación atrás y acceso directo sin sesión.
- [x] 2.4 Mostrar indisponibilidad temporal ante fallos del servicio. Simular una interrupción y verificar la opción de reintento y el acceso a las páginas públicas.

## 3. Presentación de trabajos

- [x] 3.1 Unificar las áreas y los plazos con la información pública. Probar con reloj controlado el instante de apertura, el cierre exclusivo, una zona horaria de navegador distinta y la carga deshabilitada.
- [x] 3.2 Crear el formulario con título, autores ordenables, área y adjunto. Comprobar con teclado y en móvil que se pueden agregar y reordenar autores y corregir campos sin perder los demás datos.
- [x] 3.3 Validar datos, cantidad, tamaño y estructura del archivo en el servidor. Probar un PDF y un DOCX válidos, archivo vacío, extensión incongruente, tamaño excedido, múltiples archivos y área inexistente.
- [x] 3.4 Implementar la recepción con propietario derivado de la sesión y control del plazo en el servidor. Verificar que una entrega válida conserva los bytes y la autoría y que una entrega fallida no crea registros parciales.
- [x] 3.5 Registrar la clave por intento y comparar los datos y el contenido del adjunto en reintentos. Simular doble clic, pérdida de respuesta, recuperación después del cierre y conflicto por cambio de archivo. Verificar que se conserva un único registro por intento.

## 4. Comprobantes y acceso privado

- [x] 4.1 Mostrar el comprobante con identificador, título, hora local y estado «Recibido». Verificar que aparece solo después de confirmar la entrega y que explica que la evaluación está pendiente.
- [x] 4.2 Implementar «Mis resúmenes» y detalle. Probar el estado vacío y la consulta de dos trabajos distintos después de volver a ingresar y tras el cierre.
- [x] 4.3 Servir la descarga protegida desde el servidor sin caché compartida. Comparar los archivos descargados con los originales y comprobar el rechazo de enlaces directos ajenos y sesiones vencidas.

## 5. Publicación y continuidad

- [x] 5.1 Conectar la navegación, la portada y la circular con el formulario y el estado de la convocatoria. Verificar la coherencia con el calendario y comprobar en los cuatro estados que los enlaces de correo se usan exclusivamente para consultas.
- [x] 5.2 Ejecutar el recorrido de registro a descarga en escritorio y móvil con ambos formatos. Registrar resultados junto con `npm run lint` y `npm run build`.
- [x] 5.3 Ensayar en un entorno de prueba el aislamiento de la API, el límite del proxy, la persistencia tras reiniciar, la recuperación de una copia y la suspensión de envíos. Verificar que sobreviven los comprobantes y sus archivos.
- [x] 5.4 Documentar el horario de cierre y el tamaño definitivo antes de activar el portal. Verificar que la configuración incompleta impide nuevas entregas y que la reversión conserva los datos sin habilitar la recepción por correo.
- [x] 5.5 Actualizar automáticamente la portada, la primera circular web y el portal al abrir y cerrar la recepción a medianoche de Catamarca. Verificar en `tests/plazos.test.mjs` y `tests/publicacion.test.mjs` los límites horarios, el cambio sin recarga desde otra zona horaria, la reanudación de una pestaña y la conservación del formulario con el envío deshabilitado al cierre.
