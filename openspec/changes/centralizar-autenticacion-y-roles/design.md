## Context

`app/api/servicio.ts` autentica en `investigadores` y pasa el identificador de la cuenta a las rutas de resúmenes. La descarga compara ese valor con `resumenes.investigador`. Las reglas de la migración inicial hacen la misma comparación. Al separar las colecciones, los identificadores de cuenta y perfil serán distintos. Cambiar solo el nombre de la colección de autenticación rompería el acceso a los trabajos.

El proyecto ya usa sesiones de ocho horas en cookie HttpOnly, comprobación de origen, una clave de servidor para altas y OAuth con PKCE. La prueba de Google en producción llegó al proveedor y falló en el intercambio por falta del secreto de cliente. La última consulta de las tres colecciones dio cero registros. Ambos datos son antecedentes que se deben verificar al desplegar.

## Goals / Non-Goals

- Conservar un solo inicio de sesión y evaluar permisos en el servidor en cada solicitud. El portal tendrá vistas por función que se pueden combinar.
- Mantener el contrato de las presentaciones, la privacidad de archivos y la disponibilidad del sitio público durante el cambio.
- Quedan fuera la evaluación científica, la asignación de trabajos, el perfil de especialidades del evaluador, la gestión de contraseñas ajenas y la administración de infraestructura. Una etapa posterior deberá impedir la autoevaluación.

## Decisions

### 1. Separar identidad, datos académicos y permisos

| Colección | Tipo y relaciones | Invariantes |
| --- | --- | --- |
| `users` | Auth existente. Nombre, correo, métodos de ingreso, `roles` de selección múltiple y `versionRoles` | Correo único normalizado. Valores de rol sin duplicados. La versión aumenta en cada cambio efectivo. |
| `investigadores` | Base. `usuario` obligatorio, relación simple a `users` con índice único | Conservar los datos académicos históricos sin solicitarlos. Titular inmutable. Sin credenciales ni copia del correo. |
| `resumenes` | Base. `investigador` apunta al perfil | Conservar el índice único por perfil y `claveEnvio`, huella, autores, archivo protegido y comprobante. |
| `cambios_roles` | Base. Cuenta afectada, actor, origen, fecha, roles anteriores y posteriores y versión | Una entrada por cambio efectivo. Acceso técnico restringido, sin tokens, contraseñas ni correos. |

Un conjunto acotado de tres roles simplifica comprobar permisos acumulados. Un rol exclusivo obligaría a alternar cuentas. Mantener autenticación por separado duplicaría vínculos con Google. Una tabla de permisos configurables añadiría complejidad sin una necesidad actual.

### 2. Alta y sesión comunes

Usar `users` en registro, contraseña, lista de métodos, canje de Google y renovación. Inspeccionar los campos existentes y unificar el nombre del portal en `users.name`, incluido el mapeo de Google. Conservar las respuestas en español, el origen permitido, el límite de sesión, PKCE y las cookies privadas. El navegador solo interviene en la suscripción anónima y el retorno. Los secretos del proveedor permanecen en PocketBase.

Next.js acepta únicamente campos públicos y fija el rol investigador en los datos de creación por ambos métodos. PocketBase exige el encabezado privado, correo obligatorio, versión cero y rol inicial único. El proveedor nativo Google solo aporta el correo verificado. No aceptar un correo del navegador en el canje. Conservar la protección de PocketBase para cuentas con contraseña sin verificar. Probar que un correo no acreditado no permite tomar el control de una cuenta. Nunca inicializar roles al renovar sesión o vincular una identidad existente.

Crear o recuperar el perfil al requerir funciones de investigador. Si hay dos altas simultáneas del perfil, resolver la colisión por el índice único y recuperar el registro del titular. Si falla su preparación, indicar que se puede reintentar sin registrar otra cuenta. Conservar el perfil al retirar el rol. Ni la existencia del perfil ni un nuevo ingreso conceden permisos.

### 3. Aplicar la misma autorización en el portal y PocketBase

`GET /api/sesion` devuelve nombre, roles actuales y tiempo restante tras validar la sesión contra `users`. Ante sesión inválida, limpiar la cookie y responder 401. Ante permisos insuficientes, responder 403 y actualizar la vista. Para archivos o trabajos ajenos mantener la respuesta de recurso inexistente. La interfaz vuelve a consultar al recuperar el foco o recibir una denegación. No usar roles guardados en el navegador para autorizar.

| Operación | Condición adicional a la sesión vigente |
| --- | --- |
| Consultar y editar Mi perfil | Cualquier rol vigente. Solo se admite el nombre completo de la cuenta autenticada en `users.name`. |
| Consultar y descargar trabajos | Rol investigador y perfil cuyo `usuario` coincide con la cuenta. |
| Presentar | Los controles anteriores y la convocatoria habilitada. Recuperar primero los reintentos ya confirmados del mismo titular. |
| Ver el estado de evaluación | Rol evaluador. Mostrar el aviso de etapa pendiente sin datos de trabajos. |
| Buscar cuentas y modificar roles | Rol administrador comprobado en el momento de la operación. |
| Ver estado de cuenta y salir | Cualquier cuenta, incluso sin roles. |

Separar en Next.js la comprobación de sesión de la resolución de un perfil. Ignorar como fuente de autoridad cualquier identificador enviado por el navegador. En todas las rutas de resúmenes usar el identificador del perfil resuelto. Aplicar también [reglas de PocketBase](https://pocketbase.io/docs/api-rules-and-filters/) sobre colección, pertenencia al rol y propietario de la relación, incluida la descarga protegida. Bloquear las escrituras generales de roles, verificación, vínculos y auditoría. Mantener la API de datos privada. Una consulta directa no debe eludir el portal.

### 4. Panel y cambios atómicos

Incorporar «Administración» en `/portal` con búsqueda paginada por nombre o correo. Mostrar únicamente los datos necesarios para identificar la cuenta y revisar sus roles. Confirmar con la cuenta y el antes y después. El administrador puede retirar su propio rol si queda otro administrador. Informar el efecto antes de guardar.

Proponer `GET /api/admin/usuarios` y `PUT /api/admin/usuarios/[id]/roles` en Next.js. Usar la sesión renovada del actor y la cabecera privada de Next.js con la [API de lotes](https://pocketbase.io/docs/api-records/) de PocketBase. El proceso web no necesita credenciales de superusuario. La vía ordinaria de edición de `users` queda bloqueada para estos atributos.

Next.js lee primero la última secuencia global de auditoría y luego vuelve a comprobar actor, destinatario, versión y administradores restantes. Envía en un único lote una entrada de auditoría con la secuencia siguiente (índice único) y la actualización versionada. Cualquier cambio de roles concurrente provoca una colisión y revierte todo el lote. Esta garantía requiere que todos los cambios, incluida la inicialización técnica, utilicen el mismo protocolo. Restringir el acceso de red, la lectura y la escritura mediante reglas. Rechazar con conflicto las ediciones obsoletas y volver a cargar antes de confirmar. Un conjunto idéntico no genera otro evento. Hacer estas operaciones por llamadas independientes desde Next.js permitiría que dos revocaciones simultáneas eliminaran a todos los administradores.

Designar una sola vez al primer administrador mediante una operación técnica restringida y auditable sobre un identificador verificado por el responsable del despliegue. Comprobar que aún no haya administradores, conservar sus otros roles y rechazar repeticiones. No elegir al primero que se registre ni usar una dirección fija en el código.

## Risks / Trade-offs

- **Privilegios persistentes en sesiones abiertas** → Resolver roles actuales por operación y comprobar la revocación con dos navegadores. Los archivos que ya se descargaron quedan fuera del control del portal.
- **Proveedor mal configurado** → Verificar en `users` el ID, secreto, mapeo del nombre y retorno autorizado `https://pb-jatrami2027.epixum.com/api/oauth2-redirect`. Probar el canje completo con consentimiento. Ver el selector de Google por sí solo no acredita el ingreso.
- **Nueva dependencia de despliegue** → Validar la versión real del VPS frente a la referencia local 0.40.6 y la API de lotes habilitada para dos operaciones. Si faltan los controles, bloquear altas y administración hasta restaurarlos.
- **Acceso a información personal** → Limitar las respuestas del directorio al panel autorizado. Mantener el MCP de uso diario en modo de lectura y mostrar totales y diferencias de esquema sin datos personales ni valores de reglas.

## Migration Plan

1. Ensayar en una copia aislada el esquema inicial y la actualización. El VPS se configuró por API. Verificar el estado real antes de aplicar una migración incremental. Evitar repetir la migración inicial o intentar convertir en el lugar una colección Auth en Base.
2. Suspender altas y escrituras privadas, mantener el sitio público y respaldar esquema, datos, archivos, configuración y versiones. Comprobar restauración. Volver a contar `users`, `investigadores`, `resumenes` y comprobar identidades externas y referencias.
3. Con las colecciones vacías, conservar `users`, retirar de servicio la identidad antigua, crear el perfil Base y reorientar la relación de trabajos. Si hay datos, detener la ruta para instancias vacías. Preparar en una copia una correspondencia explícita de cuenta anterior, cuenta nueva y perfil. Resolver coincidencias ambiguas con el responsable y comprobar credenciales o recuperación, vínculos externos, titularidad, comprobantes y archivos antes de autorizar el corte. Sin correspondencia comprobada, conservar el sistema anterior.
4. Aplicar el esquema, las reglas y la configuración de lotes junto con la nueva versión del portal. Deshabilitar el ingreso anterior, invalidar las sesiones antiguas y probar los dos métodos en `users`. Designar al primer administrador y comprobar la asignación y revocación de prueba sin entregar trabajos ficticios en producción.
5. Habilitar el acceso tras verificar el aislamiento. Mantener la apertura el 21/12/2026 a las 00:00 y el cierre al comenzar el 16/03/2027, en hora de Catamarca. Conservar el máximo de 10 MiB por PDF o DOCX.
6. Si falla la verificación antes de reabrir, restaurar juntos el respaldo, la configuración de lotes y la versión previa del portal. Si hubo escrituras nuevas, suspenderlas, respaldarlas y conciliarlas antes de revertir. Nunca sobrescribir entregas posteriores al respaldo.
