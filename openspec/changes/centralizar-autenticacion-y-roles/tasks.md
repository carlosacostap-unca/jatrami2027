## 1. Esquema y transición de datos

- [x] 1.1 Preparar una comprobación de versión, colecciones, referencias, proveedores y disponibilidad de la API de lotes. Verificar que informa incompatibilidades sin imprimir secretos ni datos personales.
- [x] 1.2 Crear la migración incremental de `users`, el perfil Base `investigadores`, `resumenes` y `cambios_roles`. Probar una instalación nueva y otra vacía configurada por API sin repetir la migración inicial.
- [x] 1.3 Proteger las instancias con datos. Ensayar con cuentas y archivos sintéticos que la ruta para colecciones vacías se detiene y que la conciliación conserva identidades, comprobantes y documentos byte por byte.
- [x] 1.4 Actualizar `scripts/esquema-pocketbase.mjs` y el MCP. Verificar que detectan una relación o regla incorrecta, distinguen cuentas de perfiles y mantienen las herramientas diarias en modo de lectura.

## 2. Autenticación centralizada

- [x] 2.1 Restringir el alta pública y asignar el rol inicial en PocketBase. Probar ambos métodos, el primer registro del sistema, campos de privilegios inyectados y solicitudes directas sin autorización del portal.
- [x] 2.2 Adaptar `app/api/servicio.ts`, registro y sesión a `users`. Probar acceso por contraseña, correo duplicado, renovación, roles actuales, cierre, vencimiento, rechazo de sesiones antiguas y caída de PocketBase.
- [x] 2.3 Migrar la lista de proveedores y el canje a `users`. Adaptar `tests/google.test.mjs` para comprobar alta, reingreso, vinculación verificada, correo no acreditado, cancelación, fallo de canje y protección de la sesión.
- [x] 2.4 Separar la validación de identidad de los controles por rol. Probar en sesiones abiertas que cada operación consulta los permisos vigentes y que editar datos del navegador no concede acceso.

## 3. Perfil académico y trabajos

- [x] 3.1 Crear o recuperar el perfil por su relación única con `users`. Probar solicitudes simultáneas, recuperación tras fallo y restitución del rol sin duplicar perfiles.
- [x] 3.2 Incorporar consulta y edición del perfil propio en el portal. Verificar que institución, país y ORCID pueden quedar vacíos y que editar el perfil no cambia titularidad, roles ni firmas.
- [x] 3.3 Adaptar las reglas de PocketBase y las rutas de `/api/resumenes` al identificador del perfil. Probar con identificadores de usuario y perfil distintos el envío, reintento, historial y descarga protegida.
- [x] 3.4 Verificar en Next.js y directamente en PocketBase la denegación de perfiles y archivos ajenos, la revocación durante la sesión y la recuperación del historial al restituir el rol.

## 4. Administración de roles

- [x] 4.1 Implementar el alta técnica del primer administrador. Probar que exige una cuenta verificada designada explícitamente, conserva los demás roles, registra el cambio y rechaza una segunda inicialización.
- [x] 4.2 Incorporar la búsqueda paginada por nombre o correo en PocketBase y Next.js. Verificar que solo administradores reciben los campos permitidos y que el resto no puede enumerar cuentas.
- [x] 4.3 Implementar la actualización transaccional de roles y su auditoría. Probar roles desconocidos, cambios sin efecto, escrituras obsoletas, fallos de auditoría y revocaciones concurrentes que dejarían el portal sin administradores.
- [x] 4.4 Conectar el panel del portal con búsqueda, selección múltiple, confirmación y cancelación. Verificar en escritorio y móvil que muestra el antes y el después, explica conflictos y actualiza la vista tras guardar.
- [x] 4.5 Adaptar la navegación a todas las combinaciones de roles. Comprobar los ocho conjuntos posibles, incluido el vacío, y que el rol evaluador por sí solo nunca permite leer resúmenes.

## 5. Verificación y publicación

- [x] 5.1 Ejecutar `npm run lint`, `npm run build` y `npm test` con PocketBase aislado. Registrar resultados y comprobar los plazos de Catamarca, PDF y DOCX de hasta 10 MiB, reintentos tras el cierre y disponibilidad pública.
- [x] 5.2 Actualizar `PORTAL.md` con el despliegue conjunto de la API de lotes, esquema y portal, configuración de Google en `users`, primer administrador, respaldo y reversión. Ensayar el procedimiento completo y comprobar que no se pierden escrituras posteriores al respaldo.
- [ ] 5.3 En el corte autorizado, suspender escrituras, repetir el inventario y validar la copia restaurable. Aplicar la ruta ensayada solo si coinciden los datos y verificar el bloqueo del ingreso antiguo y la API privada.
- [ ] 5.4 Comprobar en producción con una cuenta autorizada el alta y reingreso por Google con el mismo identificador y un único perfil, el ingreso por contraseña y el panel del primer administrador. Registrar resultados sin secretos, comprobar permisos desde otra sesión y restablecer el calendario previsto si pasan los controles.
