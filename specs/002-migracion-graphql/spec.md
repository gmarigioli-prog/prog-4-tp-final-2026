# Feature Specification: Migración de la API y el frontend a GraphQL

**Feature Branch**: `002-migracion-graphql`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Quiero migrar el front end de la página y la API a GraphQL de acuerdo con las especificaciones ya acordadas. Es importante que no se borren funcionalidades ya establecidas ni que se modifiquen los tests mas allá de adaptarlos al cambio. Es necesario que los cambios realizados sigan el método de TDD."

## Clarifications

### Session 2026-12-17

- Q: ¿Quién debe poder eliminar reseñas una vez que la función pase a GraphQL? → A: Solo administradores pueden eliminar reseñas.

### Session 2026-12-18

- Q: ¿Cuántas tarjetas debe conservar el resumen del panel y qué información muestra cada una? → A: Cuatro: facturación total, pedidos registrados, producto más vendido y unidades vendidas por tipo.
- Q: ¿Dónde debe quedar registrada la evidencia de que cada prueba de migración falló antes de implementar y pasó después? → A: En un registro TDD enlazado al PR.

### Session 2026-12-19

- Q: ¿Qué protección CSRF se aplica a GraphQL y qué controles de transporte deben probarse? → A: Habilitar `csrfPrevention` de Apollo y exigir token doble en todas las mutaciones, excepto `login`, que mantiene la exención actual. Las cookies `sid` y `csrf` usan `SameSite=Lax`; la subida preservada también mantiene el token doble. Las pruebas actuales de seguridad deben conservar sus expectativas.
- Q: ¿Qué tipos describen los pedidos y las contraseñas existentes? → A: `Pedido` no contiene `items`; `PedidoConItems` agrega `items: PedidoItem[]`, mientras `ItemPedido` es la entrada del servicio. `Usuario.password` existe en el modelo y su autenticación y almacenamiento se implementan en `usuarios.service.ts`.
- Q: ¿Cómo se validan las entradas de las mutaciones? → A: Cada resolver de mutación valida sus entradas con Zod; una entrada inválida produce `BAD_USER_INPUT`. Las pruebas unitarias de resolver cubren esos casos antes de implementar.
- Q: ¿Qué expectativas de seguridad deben conservarse al migrar los tests a GraphQL? → A: Mantener las aserciones vigentes de login y fuerza bruta: login no exige token doble; los errores de credenciales siguen siendo genéricos, la inyección no crea sesión y los intentos repetidos conservan el bloqueo y los estados HTTP que aceptan los tests actuales. Los demás cambios se limitan al transporte/envoltorio GraphQL, sin reducir cobertura.
- Q: ¿Qué requisitos tiene la creación de reseñas? → A: Requiere sesión activa y texto y puntuación obligatorios; la puntuación es un entero entre 1 y 5. El texto conserva el mínimo actual de 3 caracteres, admite hasta 500 y se rechaza si supera el límite. Se conserva el campo `autor` y sus restricciones actuales. El sitio público incorpora un flujo de login usando la mutación existente.
- Q: ¿Cómo se aplica TDD a la lista completa de tareas? → A: Cada cambio de código, configuración o contrato tiene una prueba diseñada primero, ejecutada en rojo antes del cambio y en verde después. Las tareas de configuración incluyen explícitamente su paso de prueba previa; las tareas de documentación usan una verificación de consistencia previa.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Usar el sitio público (Priority: P1)

Como cliente, quiero consultar y filtrar el catálogo, armar un pedido y poder
iniciar sesión desde el sitio para publicar una reseña, para seguir usando las
funciones actuales sin depender de la API REST retirada.

**Why this priority**: El catálogo y la realización de pedidos son el flujo
principal del sitio.

**Independent Test**: Como visitante, consultar y filtrar el catálogo, enviar
un pedido con mesa y cliente, y consultar reseñas. Después intentar publicar
sin sesión, iniciar sesión desde el sitio, volver al formulario y publicar la
reseña; verificar el rechazo anónimo y los resultados de negocio vigentes.

**Acceptance Scenarios**:

1. **Given** que el catálogo tiene productos, **When** un cliente lo consulta o
   aplica filtros de tipo, variedad o texto de búsqueda, **Then** ve los mismos
   productos y datos que antes de la migración.
2. **Given** que el cliente agregó productos al carrito y proporcionó una mesa
   y un nombre de cliente válidos, **When** confirma el pedido, **Then** se
   guarda y su total se calcula con las reglas de negocio existentes.
3. **Given** que hay reseñas existentes, **When** un visitante abre la sección
   de reseñas, **Then** puede consultarlas sin iniciar sesión.
4. **Given** que un cliente tiene una sesión activa, **When** publica una reseña
   con texto y puntuación válidos, **Then** se crea y aparece en la lista.
5. **Given** un visitante sin sesión, **When** intenta publicar una reseña,
   **Then** se rechaza con `UNAUTHENTICATED` y el sitio ofrece iniciar sesión
   usando el flujo existente; con credenciales válidas puede volver al
   formulario y completar la publicación.
6. **Given** que falta la mesa o el nombre del cliente al confirmar un pedido,
   **When** se envía, **Then** se rechaza con `BAD_USER_INPUT` y no se crea.

---

### User Story 2 - Iniciar sesión y usar el panel (Priority: P1)

Como usuario o miembro del personal, quiero iniciar sesión desde el panel y
operar las funciones habilitadas para mi rol, para que la sesión y el acceso a
las funciones administrativas conserven su comportamiento.

**Why this priority**: El panel y la sesión permiten administrar el servicio
diario de la cafetería.

**Independent Test**: Desde el panel, probar inicio y cierre de sesión,
consulta del usuario actual y acceso permitido/denegado para distintos roles;
verificar que la cookie y las reglas de sesión se conserven.

**Acceptance Scenarios**:

1. **Given** credenciales válidas, **When** el usuario inicia sesión, **Then**
   obtiene su sesión y el panel muestra las funciones permitidas por su rol.
2. **Given** una sesión activa, **When** el usuario consulta su identidad o
   cierra sesión, **Then** se mantiene el resultado vigente y el cierre invalida
   la sesión según el comportamiento establecido.
3. **Given** un usuario sin el rol requerido o sin sesión, **When** intenta una
   función protegida, **Then** la operación se rechaza sin revelar información
   protegida ni modificar datos.
---

### User Story 3 - Administrar pedidos, catálogo y reportes (Priority: P2)

Como administrador o miembro del personal autorizado, quiero consultar y
gestionar los pedidos, productos, usuarios y reportes que hoy ofrece el panel,
para que la migración no elimine ninguna capacidad administrativa.

**Why this priority**: Estas funciones mantienen la operación, la configuración
del catálogo y la visibilidad de las ventas.

**Independent Test**: Desde el panel, consultar pedidos y sus detalles, cambiar
un estado, ejecutar las operaciones de catálogo y usuarios disponibles según
el rol, y consultar cada reporte existente.

**Acceptance Scenarios**:

1. **Given** pedidos registrados, **When** el personal consulta la lista o un
   pedido y actualiza su estado, **Then** ve los mismos datos y la modificación
   persiste como antes.
2. **Given** un administrador autorizado, **When** administra productos o
   usuarios, **Then** puede realizar las operaciones existentes y los roles no
   autorizados continúan rechazados.
3. **Given** ventas registradas, **When** el administrador consulta facturación,
   unidades por tipo, producto más vendido, ticket promedio o ventas por
   variedad, **Then** cada reporte mantiene su significado y resultado.
4. **Given** una reseña existente, **When** un administrador la elimina,
   **Then** deja de aparecer; un usuario anónimo o sin rol de administrador no
   puede eliminarla.
5. **Given** ventas registradas, **When** el administrador abre el resumen del
   panel, **Then** conserva las cuatro tarjetas de facturación total, pedidos
   registrados, producto más vendido y unidades vendidas por tipo con sus
   resultados actuales.

---

### User Story 4 - Mantener seguridad y recursos existentes (Priority: P1)

Como responsable del proyecto, quiero que la migración conserve las medidas de
seguridad, la persistencia, la salud del servicio y la carga de imágenes, para
que el cambio de interfaz no rompa las operaciones ni las garantías existentes.

**Why this priority**: La API y el frontend comparten sesión, controles de
seguridad, recursos y almacenamiento que deben sobrevivir al cambio.

**Independent Test**: Ejecutar los casos funcionales y de seguridad migrados,
probar la ruta de salud y la carga y consulta de imágenes, y levantar el
proyecto con el procedimiento Docker Compose documentado.

**Acceptance Scenarios**:

1. **Given** una mutación GraphQL protegida sin token doble válido, **When** se
   envía, **Then** se rechaza; con cookie y cabecera coincidentes, origen
   permitido y permisos suficientes, conserva el resultado permitido.
   `login` mantiene la excepción actual al token doble y conserva
   `csrfPrevention` de Apollo y el límite de intentos.
2. **Given** un administrador con una imagen válida, **When** la carga por la
   ruta existente, **Then** se conserva la respuesta y la imagen queda
   disponible en la ruta de publicación existente.
3. **Given** que se consulta `GET /api/salud` o se inicia el proyecto con el
   comando Docker Compose documentado, **When** el servicio está disponible,
   **Then** la salud responde como antes y el entorno levanta correctamente.

## Inventario de rutas REST, consumidores y pruebas

Este inventario es la línea base de compatibilidad para SC-003 y SC-004. La
matriz caso por caso de las pruebas actuales se mantiene en
[matriz-pruebas-migracion.md](matriz-pruebas-migracion.md).

| Ruta REST actual | Destino o disposición | Consumidor actual | Acceso actual | Pruebas existentes afectadas |
|---|---|---|---|---|
| `POST /api/auth/login` | `Mutation.login` | `src/public/js/admin.js` | Público; límite de intentos; actualmente excluido del middleware CSRF | `tests/auth.test.ts`, `tests/seguridad-login.test.ts`, `tests/seguridad-fuerza-bruta.test.ts`, `tests/seguridad.test.ts` |
| `POST /api/auth/logout` | `Mutation.logout` | `src/public/js/admin.js` | CSRF; no exige sesión para responder | `tests/auth.test.ts`, `tests/seguridad.test.ts` |
| `GET /api/auth/yo` | `Query.yo` | `src/public/js/admin.js` | Sesión requerida; sin sesión responde 401 | `tests/auth.test.ts`, `tests/seguridad-login.test.ts`, `tests/seguridad.test.ts` |
| `GET /api/productos` | `Query.productos` | `src/public/js/app.js`, `src/public/js/admin.js` | Público | `tests/productos.test.ts`, `tests/seguridad.test.ts` |
| `GET /api/productos/variedades` | `Query.variedades` | `src/public/js/app.js` | Público | `tests/productos.test.ts`; agregar caso específico si no existe |
| `GET /api/productos/:id` | `Query.producto(id)` | `src/public/js/app.js` | Público | `tests/productos.test.ts`, `tests/seguridad.test.ts` |
| `POST /api/pedidos` | `Mutation.crearPedido` | `src/public/js/app.js` | Público; CSRF | `tests/pedidos.test.ts`, `tests/seguridad.test.ts`, `tests/reportes.test.ts` |
| `GET /api/pedidos` | `Query.pedidos` | `src/public/js/admin.js` | Público | `tests/pedidos.test.ts`, `tests/seguridad.test.ts` |
| `GET /api/pedidos/:id` | `Query.pedido(id)` | `src/public/js/admin.js` | Público | `tests/pedidos.test.ts` |
| `PATCH /api/pedidos/:id/estado` | `Mutation.cambiarEstadoPedido` | `src/public/js/admin.js` | Público; CSRF | `tests/pedidos.test.ts` |
| `GET /api/comentarios` | `Query.resenas` | `src/public/js/app.js` | Público | `tests/seguridad.test.ts`; agregar caso funcional de consulta |
| `POST /api/comentarios` | `Mutation.crearResena` | `src/public/js/app.js` | Sesión requerida; CSRF | `tests/seguridad.test.ts`; agregar casos funcionales y de sesión |
| `DELETE /api/comentarios/:id` | `Mutation.eliminarResena` | Sin consumidor actual identificado en `public/js/` | Actualmente público; GraphQL exige `admin` según FR-013 | `tests/seguridad.test.ts`; agregar pruebas por rol |
| `GET /api/reportes/facturacion` | `Query.reporteFacturacion` | `src/public/js/admin.js` | Público | `tests/reportes.test.ts` |
| `GET /api/reportes/cantidad-vendida` | `Query.reporteCantidadVendida` | `src/public/js/admin.js` | Público | `tests/reportes.test.ts` |
| `GET /api/reportes/mas-vendido` | `Query.reporteMasVendido` | `src/public/js/admin.js` | Público | `tests/reportes.test.ts` |
| `GET /api/reportes/ticket-promedio` | `Query.reporteTicketPromedio` | `src/public/js/admin.js` | Público | `tests/reportes.test.ts` |
| `GET /api/reportes/ventas-por-variedad` | `Query.reporteVentasPorVariedad(variedad)` | `src/public/js/admin.js` | Público | `tests/reportes.test.ts`, `tests/seguridad.test.ts` |
| `GET /api/admin/usuarios` | `Query.usuarios` | `src/public/js/admin.js` | Sesión y rol `admin` | `tests/seguridad.test.ts` |
| `PUT /api/admin/usuarios/:id` | `Mutation.actualizarUsuario` | `src/public/js/admin.js` | Sesión y rol `admin` | `tests/seguridad.test.ts` |
| `POST /api/admin/productos` | `Mutation.crearProducto` | `src/public/js/admin.js` | Sesión y rol `admin` | `tests/seguridad.test.ts` |
| `PUT /api/admin/productos/:id` | `Mutation.actualizarProducto` | `src/public/js/admin.js` | Sesión y rol `admin` | `tests/seguridad.test.ts` |
| `DELETE /api/admin/productos/:id` | `Mutation.eliminarProducto` | `src/public/js/admin.js` | Sesión y rol `admin` | `tests/seguridad.test.ts` |
| `POST /api/admin/cambiar-contrasena` | `Mutation.cambiarContrasena` | `src/public/js/admin.js` | Sesión y rol `admin`; CSRF | `tests/seguridad.test.ts` |
| `POST /api/admin/probar-conexion` | `Mutation.probarConexion` | `src/public/js/admin.js` | Sesión y rol `admin`; CSRF | `tests/seguridad.test.ts` |
| `GET /api/_diagnostico` | `Query.diagnostico` | `src/public/js/admin.js` | Sesión y rol `admin` | `tests/seguridad.test.ts` |
| `GET /api/csrf-token` | Se retira; el token doble requerido por mutaciones GraphQL protegidas y por la subida HTTP preservada se entrega al servir el sitio y se rota al iniciar sesión | `src/public/js/app.js`, `src/public/js/admin.js`, `tests/helpers.ts` | Público | `tests/seguridad.test.ts` y pruebas de integración/subida |
| `GET /api/salud` | Se conserva sin cambio | Compose/operación; sin consumidor JS identificado | Público | `tests/reportes.test.ts` |
| `POST /api/admin/subir-archivo` | Se conserva sin cambio | `src/public/js/admin.js` | Sesión y rol `admin`; CSRF | `tests/seguridad.test.ts` |
| `GET /uploads/*` | Se conserva como publicación estática | `src/public/js/app.js`, `src/public/js/admin.js` | Público | `tests/seguridad.test.ts`; agregar prueba de publicación |

## Edge Cases

- Consultar el catálogo con filtros vacíos, combinados o sin coincidencias.
- Solicitar un producto o pedido inexistente y recibir el error funcional
  equivalente sin filtrar detalles internos.
- Enviar entradas inválidas, cantidades no permitidas o una mutación GraphQL
  protegida sin cookie CSRF, con cabecera ausente o con token no coincidente.
- Crear una reseña sin sesión, sin texto o puntuación, con puntuación fuera
  del rango 1–5, o con texto de más de 500 caracteres.
- Crear un pedido sin `mesa` o `cliente`, enviando esos campos como `null` o
  con valores fuera de las restricciones del modelo.
- Usar una sesión expirada, inexistente o con un rol insuficiente.
- Intentar acceder a una función REST retirada: no debe ejecutarse como una
  operación REST alternativa.
- Cargar una imagen inválida, demasiado grande o con extensión y contenido
  incompatibles: se conservan los rechazos y límites actuales.
- Ejecutar la preparación de datos de pruebas fuera de `NODE_ENV=test`: las
  operaciones de restablecimiento y siembra no deben estar disponibles.
- Intentar eliminar una reseña sin sesión o con un rol distinto de
  administrador: la operación se rechaza y la reseña permanece.
- Enviar a GraphQL una petición de navegador que no cumpla los requisitos de
  `csrfPrevention`, un cuerpo JSON superior a 100 KB o una solicitud batch: se
  rechaza en la capa HTTP.
- Consultar `pedido(id)` sin sesión: los campos básicos de seguimiento siguen
  disponibles, pero solicitar ítems o sus productos produce `FORBIDDEN`.
- Consultar listas GraphQL sin indicar límite, con límite válido y con límite
  fuera del rango 1–100: se aplica el valor predeterminado 50, se respeta el
  máximo 100 y los valores inválidos producen `BAD_USER_INPUT`.
- Cargar pedidos con sus items para distintas cantidades de pedidos: el número
  de consultas SQL no debe crecer por cada pedido o item.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sitio público DEBE conservar la consulta y filtrado del
  catálogo, consulta de variedades y detalle de productos, carrito persistido,
  creación de pedidos con total calculado y consulta pública de reseñas. La
  creación de reseñas requiere sesión; el sitio DEBE permitir iniciar sesión
  con el flujo de autenticación existente para completar esa acción.
- **FR-002**: El panel DEBE conservar inicio y cierre de sesión, consulta de la
  sesión actual, resumen con las tarjetas facturación total, pedidos
  registrados, producto más vendido y unidades vendidas por tipo, y reportes;
  además, consulta y actualización de pedidos,
  administración de productos y usuarios, cambio de contraseña, prueba de
  conexión y consulta de diagnóstico, respetando los permisos existentes.
- **FR-003**: El frontend público y el panel DEBEN realizar sus operaciones de
  API mediante GraphQL, sin perder los flujos ni los mensajes funcionales
  existentes.
- **FR-004**: Todas las operaciones de API DEBEN estar disponibles mediante
  `POST /graphql`, excepto `GET /api/salud` y la ruta existente
  `POST /api/admin/subir-archivo`, que se conservan. La publicación bajo
  `/uploads/` DEBE seguir disponible. La carga y publicación de imágenes DEBE
  mantener sus límites, validaciones y resultados actuales.
- **FR-005**: Las rutas REST de negocio que no sean las excepciones de FR-004
  DEBEN eliminarse; no deben actuar como rutas alternativas después de la
  migración.
- **FR-006**: La base de datos, los servicios y reglas de negocio existentes,
  el middleware y la cookie de sesión, la configuración de Docker Compose y la
  ruta de salud DEBEN conservarse. La migración no debe introducir cambios de
  persistencia ni volver a implementar reglas de negocio en la interfaz.
- **FR-007**: La autenticación, autorización, manejo de sesión, límites de
  intentos, validación de entradas y respuestas de seguridad DEBEN mantener
  las garantías actuales. La protección CSRF de GraphQL y de la ruta HTTP
  preservada se especifica en FR-014. Las operaciones protegidas deben seguir
  rechazando sesiones o roles no autorizados. Los tests de seguridad de login
  y fuerza bruta DEBEN conservar sus aserciones de mensajes genéricos,
  ausencia de sesión ante inyección, exención CSRF del login y bloqueo de
  intentos repetidos; solo se adaptan ruta y envoltorio GraphQL.
- **FR-008**: Las pruebas funcionales y de seguridad existentes DEBEN adaptarse
  al nuevo contrato cuando sea necesario, pero no eliminarse ni debilitarse.
  Deben conservar las verificaciones y cobertura anteriores; las pruebas
  estáticas solo deben cambiar si una verificación depende directamente de una
  ruta o cliente REST retirado, preservando la intención de seguridad. Cada
  caso existente DEBE conservarse en la
  [matriz de migración de pruebas](matriz-pruebas-migracion.md).
- **FR-009**: Cada cambio de código, configuración o contrato DEBE seguir TDD:
  diseñar y ejecutar primero una prueba relevante que demuestre el
  comportamiento esperado, comprobar el fallo pertinente, implementar para
  hacerla pasar y refactorizar con las pruebas en verde. La evidencia de cada
  ciclo DEBE quedar en un registro TDD enlazado al PR. Las tareas de
  configuración y documentación DEBEN indicar su verificación test-first.
- **FR-010**: En `NODE_ENV=test`, los procesos de preparación y limpieza DEBEN
  disponer de las operaciones `resetear` y `sembrar` para iniciar pruebas con
  datos deterministas. Esas operaciones NO DEBEN estar disponibles en
  producción.
- **FR-011**: Las funciones de diagnóstico existentes que sean parte del
  contrato observable DEBEN conservar sus resultados seguros por el nuevo
  contrato; nunca deben exponer secretos, credenciales ni trazas internas.
- **FR-012**: Los nombres y artefactos nuevos o modificados DEBEN seguir la
  convención de idioma español del proyecto. La solución DEBE cumplir la
  constitución vigente, incluidas sus restricciones técnicas de arquitectura,
  tipado y generación de tipos.
- **FR-013**: Solo los usuarios con rol de administrador DEBEN poder eliminar
  reseñas; los usuarios anónimos y los usuarios con otros roles DEBEN recibir
  una respuesta de acceso denegado sin que se elimine la reseña.
- **FR-014**: Apollo Server DEBE tener habilitado `csrfPrevention` para
  GraphQL. Los clientes de navegador DEBEN enviar `Content-Type:
  application/json` o una cabecera propia que fuerce preflight. Toda mutación
  GraphQL, excepto `login` como en el flujo actual, DEBE exigir un
  token aleatorio en la cookie legible `csrf` y en `X-CSRF-Token`; ambos
  valores DEBEN coincidir y, si existe sesión, también con el token CSRF
  almacenado en ella. Se mantiene la validación de origen según las reglas
  existentes. Las cookies `sid` y `csrf` DEBEN conservar `SameSite=Lax`. La
  ruta preservada de subida de imágenes DEBE conservar su protección CSRF
  actual. Las mutaciones `resetear` y `sembrar` también requieren el token
  cuando se exponen en `NODE_ENV=test`. El token se entrega al
  servir el sitio y se rota al iniciar sesión; no se conserva
  `GET /api/csrf-token`.
- **FR-016**: `Mutation.crearResena` DEBE requerir una sesión activa. Sus
  entradas DEBEN validarse con Zod: `autor` obligatorio de 2 a 40 caracteres,
  `texto` obligatorio de 3 a 500 caracteres y `calificacion` obligatoria con
  valor entero entre 1 y 5. Un texto superior a 500 caracteres DEBE rechazarse,
  no truncarse. Los errores de validación DEBEN devolver `BAD_USER_INPUT`.
  `Query.resenas` sigue siendo pública.
- **FR-015**: El cuerpo JSON de GraphQL DEBE limitarse a 100 KB y el batching
  HTTP GraphQL DEBE permanecer deshabilitado. Las pruebas de integración
  DEBEN verificar ambos límites.
- **FR-017**: `Mutation.crearPedido` DEBE requerir `mesa` y `cliente`; la
  omisión o el envío de `null` para cualquiera de esos campos DEBE rechazarse
  con `BAD_USER_INPUT`. Los valores presentes DEBEN cumplir las restricciones
  canónicas de `Pedido.mesa` y `Pedido.cliente` en `data-model.md`.
- **FR-018**: `Query.pedido(id)` DEBE mantener públicos `id`, `estado`, `total`
  y `creadoEn`. Los campos `items` de `Pedido`, `PedidoConItems` y
  `PedidoSeguimiento`, y el campo `PedidoItem.producto`, DEBEN requerir un rol
  de personal mediante autorización en sus propios resolvers. Los accesos
  anónimos o de clientes a esos campos DEBEN producir `UNAUTHENTICATED` o
  `FORBIDDEN`, sin impedir el seguimiento de los campos públicos.
- **FR-019**: Las listas GraphQL de `productos`, `pedidos` y `resenas` DEBEN
  aceptar el argumento opcional `limite`, aplicar 50 si se omite y admitir
  únicamente valores enteros de 1 a 100. El servicio DEBE limitar la consulta
  SQL a ese máximo usando parámetros; límites inválidos DEBEN producir
  `BAD_USER_INPUT`. Los límites de profundidad, alias y costo existentes se
  mantienen como controles complementarios.

### Key Entities

- **Producto**: artículo del catálogo con sus datos de presentación, filtros y
  precio calculado.
- **Pedido**: compra con mesa, cliente, productos, cantidades, total, estado y
  fecha.
- **Usuario y sesión**: identidad, rol y sesión autenticada que habilita las
  operaciones del panel.
- **Reseña**: comentario público con autor, contenido y calificación.
- **Reporte**: agregación de ventas y pedidos presentada en el panel.
- **Imagen**: archivo validado asociado a la función administrativa de carga y
  disponible mediante la ruta existente.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100 % de los flujos públicos enumerados en FR-001, incluido
  el inicio de sesión para publicar una reseña, se completa después de la
  migración con los resultados especificados.
- **SC-002**: El 100 % de las funciones administrativas enumeradas en FR-002
  sigue disponible para los roles que actualmente tienen permiso.
- **SC-003**: Cada operación REST de negocio inventariada tiene una operación
  GraphQL equivalente; solo permanecen las dos excepciones enumeradas en
  FR-004.
- **SC-004**: El 100 % de los 57 casos funcionales y de seguridad existentes
  sigue representado y ejecutable tras adaptar su transporte, sin reducción
  de expectativas ni cobertura; las pruebas nuevas del flujo público de
  FR-001 y de FR-016/FR-017 se agregan a la
  [matriz de migración](matriz-pruebas-migracion.md).
- **SC-005**: Cada tarea que cambia código, configuración o contrato registra
  la prueba diseñada primero, el fallo esperado antes de implementar y el
  resultado en verde después, en un registro TDD enlazado al PR.
- **SC-006**: La ruta de salud, la carga y publicación de imágenes y el
  procedimiento Docker Compose documentado siguen operativos.
- **SC-007**: Ninguna prueba o petición en producción puede acceder a las
  operaciones de restablecimiento o siembra reservadas para el entorno de
  pruebas.
- **SC-008**: Una prueba de integración DEBE contar las consultas SQL para la
  misma selección GraphQL de pedidos e items con un pedido y con varios
  pedidos, y verificar que el número de consultas se mantiene constante, sin
  una consulta adicional por pedido o item.
- **SC-009**: Ningún pedido nuevo se crea sin `mesa` y `cliente`; las pruebas
  verifican el rechazo de cada campo ausente o `null` y la creación con ambos
  valores válidos.

## Assumptions

- La constitución vigente es la fuente normativa para las decisiones técnicas
  ya acordadas; esta especificación define alcance y comportamiento, no vuelve
  a decidirlas.
- La excepción de carga de imágenes corresponde a la ruta administrativa
  existente y su ruta de publicación actual; ambas permanecen operativas.
- Se conserva el comportamiento y las reglas de negocio actuales, no las
  vulnerabilidades que las pruebas de seguridad exigen corregir.
- Las pruebas pueden cambiar el transporte, las rutas de solicitud y las
  aserciones que dependan exclusivamente del formato REST, siempre que se
  mantenga la misma verificación de conducta, permisos y seguridad.
- El soporte para las operaciones de restablecimiento y siembra está limitado
  a `NODE_ENV=test`; las pruebas funcionales y de seguridad deben comenzar con
  datos reproducibles.
