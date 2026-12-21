# Tasks: Migración de la API y el frontend a GraphQL

**Input**: Documentos de diseño en `specs/002-migracion-graphql/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/contrato-graphql.md` y `quickstart.md`.

**Tests**: Obligatorios por TDD según `spec.md` FR-009 y la constitución. En cada
flujo, adaptar o escribir primero las pruebas, ejecutarlas y confirmar el fallo
esperado antes de cambiar la implementación.

**Regla TDD estricta**: Cada tarea que modifique código, configuración o
contratos debe tener una prueba diseñada y ejecutada antes del cambio, con el
fallo esperado registrado; después se implementa, se repite la prueba en verde
y se refactoriza. Las tareas de setup incluyen explícitamente el paso test-first
dentro de la misma tarea porque usan el runner disponible antes de configurarlo.
Los cambios documentales se validan primero con una prueba de consistencia.

**Registro TDD**: Por cada ciclo, dejar en el PR un enlace al caso, evidencia
del fallo esperado antes del cambio y resultado en verde después.

**Organization**: Las tareas se agrupan por historia para conservar incrementos
verificables; las historias P1 preceden a la historia P2.

## Formato

`- [ ] T### [P?] [US#?] Descripción con rutas de archivos`

- `[P]` indica tareas independientes que pueden prepararse en paralelo.
- `[US#]` relaciona las tareas de una fase con su historia de usuario.
- Las tareas de configuración, base y pulido no llevan etiqueta de historia.
- Las pruebas de integración que comparten PostgreSQL y el limitador de login
  se ejecutan serialmente, como se define en `plan.md`.

## Phase 1: Setup

**Purpose**: Incorporar las herramientas y scripts fijados por el plan sin
cambiar aún las operaciones de negocio.

- [X] T001 Ejecutar `npm test` y `npm run test:seguridad` con el estado inicial del proyecto antes de cambiar dependencias o código; registrar comandos, resultados y fallos preexistentes en `specs/002-migracion-graphql/registro-tdd.md` y la línea base de `specs/002-migracion-graphql/matriz-pruebas-migracion.md`.
- [X] T002 Diseñar y ejecutar primero una prueba de integridad de la matriz que detecte casos sin fuente, comportamiento o destino; corregirla y mantener los 57 casos existentes más los casos nuevos acordados en `tests/documentacion/matriz-migracion.test.cjs` y `specs/002-migracion-graphql/matriz-pruebas-migracion.md`.
- [X] T003 Primero añadir y ejecutar con `node --test` una prueba que falle por versiones faltantes o no fijadas; después fijar versiones exactas de Apollo Server, GraphQL, DataLoader, Zod, Codegen, Vitest, Vite, Supertest y Playwright y actualizar el lockfile en `tests/configuracion-migracion.test.cjs`, `package.json` y `package-lock.json`.
- [X] T004 Primero añadir y ejecutar con `node --test` una prueba roja de scripts Vitest, TypeScript y serialización de suites con estado compartido; después configurar el runner en `tests/configuracion-migracion.test.cjs`, `vitest.config.ts` y `package.json`.
- [X] T005 Primero añadir y ejecutar con `node --test` una prueba roja de generación reproducible desde SDL y ausencia de `any`; después configurar Codegen y la normalización en `tests/configuracion-migracion.test.cjs`, `codegen.ts`, `scripts/normalizar-tipos-codegen.ts` y `package.json`.
- [X] T006 Primero añadir y ejecutar con `node --test` una prueba roja del config, puerto y script E2E; después configurar Playwright en `tests/configuracion-migracion.test.cjs`, `playwright.config.ts` y `package.json`.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Montar el transporte GraphQL, el contexto tipado y las herramientas
de prueba compartidas antes de implementar operaciones de negocio.

**Checkpoint**: El servidor responde en GraphQL, TypeScript genera tipos desde
SDL y los tests pueden enviar solicitudes con sesión y cookies.

- [X] T007 Crear una prueba HTTP inicial del contrato `POST /graphql`, el formato JSON y el rechazo de métodos no admitidos en `tests/integracion/graphql.test.ts`.
- [X] T008 Implementar la inicialización de Apollo Server 4 sobre Express y su ciclo de inicio antes de `listen` en `src/app.ts`, `src/server.ts` y `src/graphql/schema.graphql`, usando un campo raíz temporal que se retirará al agregar la primera operación pública.
- [X] T009 Crear pruebas del helper de solicitudes GraphQL, persistencia de cookies y transporte de errores en `tests/helpers.test.ts`.
- [X] T010 Implementar el helper de Supertest para consultas, mutaciones, cookies, cabecera de preflight de Apollo y token doble en mutaciones GraphQL protegidas y la subida HTTP preservada en `tests/helpers.ts`.
- [X] T011 Crear pruebas del contexto de petición, identidad de sesión y aislamiento de loaders entre solicitudes en `tests/resolutores/contexto.test.ts`.
- [X] T012 Implementar el contexto tipado por petición y los DataLoaders sin caché compartida entre sesiones en `src/graphql/contexto.ts` y `src/graphql/loaders.ts`.
- [X] T013 Crear una prueba que regenere tipos y falle ante `any` en fuentes o artefactos generados en `tests/codegen.test.ts`.
- [X] T014 Generar los módulos tipados desde SDL y ajustar su salida para cumplir `strict: true` y ausencia de `any` en `src/graphql/tipos-generados.ts`, `src/graphql/tipos-pruebas-generados.ts` y `scripts/normalizar-tipos-codegen.ts`.
- [X] T015 Crear pruebas de que el esquema de producción rechaza `resetear` y `sembrar`, y de que el esquema de test las expone solo con `NODE_ENV=test` en `tests/integracion/esquema-pruebas.test.ts`.
- [X] T016 Añadir la extensión SDL de test y cargarla de forma condicional sin incorporarla al esquema de producción en `src/graphql/esquema-pruebas.graphql` y `src/app.ts`.

---

## Phase 3: User Story 1 - Usar el sitio público (Priority: P1) — MVP

**Goal**: Migrar catálogo, carrito/pedidos y reseñas públicas sin cambiar los
resultados ni validaciones de negocio existentes. Incluye el login desde el
sitio necesario para completar la publicación autenticada de reseñas.

**Independent Test**: Como visitante, consultar y filtrar el catálogo, crear
un pedido con mesa y cliente, y consultar reseñas. Intentar publicar sin
sesión, iniciar sesión desde el sitio, volver al formulario y publicar;
verificar también el rechazo de pedidos sin mesa o cliente.

### Tests for User Story 1

> Escribir/adaptar y ejecutar estas pruebas antes de implementar las operaciones.

- [X] T017 [P] [US1] Adaptar los escenarios de catálogo existentes al transporte GraphQL y añadir cobertura de filtros vacíos, combinados y sin coincidencias en `tests/productos.test.ts` y `tests/integracion/catalogo.test.ts`.
- [X] T018 [P] [US1] Añadir pruebas de resolver para selección de producto, precio de dominio y producto inexistente en `tests/resolutores/producto.test.ts`.
- [X] T019 [P] [US1] Adaptar los escenarios funcionales de creación de pedidos al contrato GraphQL y cubrir mesa/cliente obligatorios, valores ausentes o `null`, cantidades inválidas y total calculado en `tests/pedidos.test.ts` y `tests/integracion/pedidos-publicos.test.ts`.
- [X] T020 [P] [US1] Añadir primero pruebas unitarias del resolver `crearPedido` para delegación, rechazo de mesa/cliente ausentes o `null`, entradas inválidas y `BAD_USER_INPUT` en `tests/resolutores/pedido.test.ts`.
- [X] T021 [P] [US1] Añadir pruebas unitarias e integración de reseñas: sesión requerida, `autor` 2–40, `texto` 3–500, puntuación entera 1–5, rechazo sobre 500 y `BAD_USER_INPUT` en entradas inválidas en `tests/resolutores/resena.test.ts` y `tests/integracion/resenas.test.ts`.
- [X] T022 [P] [US1] Adaptar primero las pruebas de `Mutation.login`, incluyendo entrada Zod inválida (`BAD_USER_INPUT`), rate limiting contra intentos de brute force, conservar login sin token doble, igualdad de mensajes genéricos, ausencia de sesión ante payload SQL, 10 intentos y estados de bloqueo 429/403/423, credenciales inválidas con mensajes genéricos y sesión; crear un E2E completo donde el visitante intenta publicar, inicia sesión con credenciales válidas, vuelve al formulario y publica la reseña en `tests/auth.test.ts`, `tests/resolutores/usuario.test.ts` y `e2e/sitio-publico.spec.ts`.

### Implementation for User Story 1

- [X] T023 [US1] Sustituir el campo raíz temporal por las operaciones GraphQL del catálogo y conectar consultas/filtros con los servicios existentes en `src/graphql/schema.graphql`, `src/graphql/resolvers/consulta.ts` y `src/graphql/resolvers/producto.ts`; respetar `data-model.md` para `Producto.id`, `Producto.nombre`, `Producto.tipo`, `Producto.variedad`, `Producto.tamaño`, `Producto.gramos`, `Producto.precio base`, `Producto.precio por gramo`, `Producto.descripcion` y `Producto.activo`.
- [X] T024 [US1] Implementar `crearPedido` en el resolver raíz de `Mutation` y los campos anidados de `PedidoConItems`/`PedidoItem`, validando todas las entradas con Zod y traduciendo `ZodError` a `BAD_USER_INPUT` antes de delegar a `src/services/pedidos.service.ts`; exigir `mesa` y `cliente` conforme a `data-model.md` para `Pedido.mesa`, `Pedido.cliente`, `Pedido.estado`, `Pedido.total`, `PedidoConItems.items`, `ItemPedido.productoId`, `ItemPedido.cantidad`, `PedidoItem.id`, `PedidoItem.pedido_id`, `PedidoItem.cantidad`, `PedidoItem.producto_id`, `PedidoItem.precio unitario` y `PedidoItem.subtotal` en `src/tipos.ts`, `src/services/pedidos.service.ts`, `src/graphql/schema.graphql`, `src/graphql/resolvers/mutacion.ts` y `src/graphql/resolvers/pedido.ts`.
- [X] T025 [US1] Implementar `crearResena` en el resolver raíz de `Mutation`, exigir sesión activa y validar con Zod `autor` 2–40, `texto` 3–500 y `calificacion` entera 1–5; rechazar texto sobre 500 y traducir fallos a `BAD_USER_INPUT`. Mantener `Query.resenas` pública y delegar en `src/services/comentarios.service.ts`; respetar `data-model.md` para `Reseña.id`, `Reseña.autor`, `Reseña.texto`, `Reseña.calificación` y `Reseña.fecha de creación` en `src/graphql/schema.graphql`, `src/graphql/resolvers/consulta.ts`, `src/graphql/resolvers/mutacion.ts` y `src/graphql/resolvers/resena.ts`.
- [X] T026 [US1] Implementar `Mutation.login` para el sitio público: validar con Zod, conservar respuestas genéricas, crear/rotar la sesión y reutilizar el rate limiter y los servicios existentes; exponer solo los campos públicos del usuario y regenerar tipos desde SDL, respetando `data-model.md` para `Usuario.id`, `Usuario.username`, `Usuario.password`, `Usuario.rol`, `Usuario.nombre`, `Sesion.sid`, `Sesion.usuario`, `Sesion.expiración por inactividad`, `Sesion.expiración absoluta` y `Sesion.token CSRF` en `src/graphql/schema.graphql`, `src/graphql/resolvers/mutacion.ts`, `src/graphql/resolvers/usuario.ts`, `src/graphql/tipos-generados.ts` y `codegen.ts`.
- [X] T027 [US1] Migrar las consultas de catálogo, variedad y detalle a GraphQL manteniendo filtros y mensajes actuales en `src/public/js/app.js`.
- [X] T028 [US1] Migrar el carrito persistido y el envío de pedidos al contrato GraphQL sin recalcular reglas de negocio en el navegador; enviar `mesa` y `cliente` requeridos desde el formulario y adjuntar `X-CSRF-Token` desde la cookie `csrf` a `crearPedido` en `src/public/index.html` y `src/public/js/app.js`.
- [X] T029 [US1] Migrar consulta y envío autenticado de reseñas a GraphQL e integrar el formulario de login público; ante `UNAUTHENTICATED`, permitir autenticarse y volver al formulario; conservar el campo `autor`, adjuntar `X-CSRF-Token` desde `csrf`, actualizar `maxlength` a 500 y conservar la validación mínima de 3 caracteres en `src/public/index.html` y `src/public/js/app.js`.
- [ ] T030 [US1] Ejecutar y corregir la suite funcional y E2E de la historia, verificando los resultados definidos en `tests/productos.test.ts`, `tests/pedidos.test.ts`, `tests/integracion/` y `e2e/sitio-publico.spec.ts`.

---

## Phase 4: User Story 2 - Iniciar sesión y usar el panel (Priority: P1)

**Goal**: Migrar el uso de autenticación en el panel, logout y consulta de
identidad, reutilizando el `Mutation.login` y la sesión establecidos en US1.

**Independent Test**: Iniciar/cerrar sesión desde el panel, consultar `yo` y
probar acceso permitido/denegado con sesiones y roles distintos.

### Tests for User Story 2

> Escribir/adaptar y ejecutar estas pruebas antes de implementar la autenticación GraphQL.

- [x] T031 [P] [US2] Adaptar primero las pruebas de logout y sesión actual a GraphQL; conservar las aserciones de login ya migradas en US1, HTTP 200/401 y todos los mensajes y resultados de seguridad en `tests/auth.test.ts` y `tests/integracion/autenticacion.test.ts`.
- [x] T032 [P] [US2] Añadir pruebas unitarias para `Mutation.logout` y `Query.yo`, incluyendo usuario anónimo, sesión expirada y permisos, en `tests/resolutores/usuario.test.ts`.
- [x] T033 [P] [US2] Crear primero escenarios E2E de login/logout y permisos del panel, sin repetir el flujo público ya cubierto en US1, en `e2e/panel-administracion.spec.ts`.

### Implementation for User Story 2

- [x] T034 [US2] Implementar `logout` en `Mutation` y `yo` en `Query`, usando la sesión existente y sin exponer secretos; exigir token doble en `logout` y conservar sus respuestas actuales en `src/graphql/schema.graphql`, `src/graphql/resolvers/consulta.ts` y `src/graphql/resolvers/mutacion.ts`.
- [x] T035 [US2] Integrar en el panel el `Mutation.login` ya implementado en US1 y migrar logout, conservando estados, mensajes y permisos; adjuntar `X-CSRF-Token` desde `csrf` a `logout` en `src/public/js/admin.js`.
- [x] T036 [US2] Regenerar y validar tipos de los resolvers de autenticación desde SDL en `src/graphql/tipos-generados.ts` y ejecutar `npm run codegen` y `npm run typecheck`.
- [x] T037 [US2] Ejecutar los tests de autenticación y el escenario E2E de forma aislada y resolver regresiones sin alterar `middleware/sesion.ts` en `tests/auth.test.ts`, `tests/integracion/autenticacion.test.ts` y `e2e/panel-administracion.spec.ts`.

---

## Phase 5: User Story 4 - Mantener seguridad y recursos existentes (Priority: P1)

**Goal**: Preservar CSRF, autorización, límites de consulta, manejo seguro de
errores, operaciones de test y excepciones HTTP.

**Independent Test**: Ejecutar casos funcionales y de seguridad migrados,
probar mutaciones con/sin CSRF, salud, carga/publicación de imágenes y
aislamiento de `resetear`/`sembrar` respecto de producción.

### Tests for User Story 4

> Adaptar o escribir pruebas y confirmar el fallo antes de modificar la seguridad o las rutas.

- [ ] T038 [P] [US4] Adaptar primero las pruebas de CSRF, origen, autorización y cookies para exigir token doble en toda mutación excepto `login`, conservar `SameSite=Lax`, exigir sesión al crear reseñas y probar el límite de 500 con una sesión autenticada; preservar las aserciones de subida en `tests/seguridad.test.ts`.
- [X] T039 [P] [US4] Añadir pruebas de rechazo por profundidad, alias y costo, y de normalización de errores sin secretos en `tests/integracion/seguridad-graphql.test.ts`.
- [X] T040 [P] [US4] Migrar los escenarios de seguridad de login al contrato GraphQL sin reducir aserciones: conservar login sin token doble, igualdad de mensajes genéricos, ausencia de sesión ante payload SQL, 10 intentos y estados de bloqueo 429/403/423; adaptar solo ruta y lectura de `errors[]`, manteniendo aislamiento del rate limiter en `tests/seguridad-login.test.ts` y `tests/seguridad-fuerza-bruta.test.ts`.
- [ ] T041 [P] [US4] Añadir pruebas de regresión para `GET /api/salud`, carga de imágenes, validaciones y publicación estática en `tests/integracion/excepciones-http.test.ts`.
- [ ] T042 [P] [US4] Añadir pruebas de disponibilidad de `resetear`/`sembrar` solo en test y de datos deterministas en `tests/integracion/preparacion.test.ts`.
- [ ] T043 [US4] Añadir pruebas de que diagnóstico y errores no revelan credenciales, secretos ni trazas internas en `tests/seguridad.test.ts`.
- [X] T044 [US4] Añadir pruebas de integración para `csrfPrevention` de Apollo (JSON y cabecera de preflight aceptados; contenido no permitido rechazado), rechazo de toda mutación salvo `login` sin token o con valores distintos, inclusión de `resetear`/`sembrar` solo en test, cookies `sid` y `csrf` con `SameSite=Lax`, límite de cuerpo revisado en T074 y no batching; preservar los status HTTP de seguridad actuales en `tests/integracion/seguridad-graphql.test.ts`.

### Implementation for User Story 4

- [ ] T045 [US4] Habilitar `csrfPrevention` de Apollo y exigir token doble en todas las mutaciones excepto `login`, incluyendo `resetear`/`sembrar` en test; configurar `SameSite=Lax` para `sid`/`csrf`, límite JSON de 100 KB y no batching; entregar/rotar el token, preservar la subida y retirar `GET /api/csrf-token` en `src/server.ts`, `src/app.ts` y `src/graphql/seguridad.ts`.
- [X] T046 [US4] Implementar límites de profundidad 8, máximo 10 alias, costo máximo 1000 y `formatError` seguro sin truncar resultados de negocio en `src/graphql/seguridad.ts`.
- [X] T047 [US4] Verificar y corregir, guiado por las pruebas previas, que `Mutation.login` de US1 conserva el rate limiter existente, HTTP 200 para login válido, HTTP 401 y mensajes genéricos para credenciales inválidas, y los status 429/403/423 al limitar intentos; no exigir token CSRF doble para login en `src/app.ts`, `src/graphql/resolvers/mutacion.ts`, `tests/seguridad-login.test.ts`, `tests/seguridad-fuerza-bruta.test.ts` y `tests/integracion/seguridad-graphql.test.ts`.
- [ ] T048 [US4] Separar la carga de imágenes en la ruta HTTP preservada, manteniendo autorización, validación, límites y almacenamiento existentes en `src/routes/subida-imagenes.routes.ts` y `src/app.ts`.
- [ ] T049 [US4] Implementar `resetear` y `sembrar` como resolvers registrados solo con `NODE_ENV=test`, exigiendo token CSRF doble en HTTP y usando la preparación existente en `src/graphql/esquema-pruebas.graphql`, `src/graphql/resolvers/mutacion.ts` y `tests/helpers.ts`.
- [ ] T050 [US4] Exponer por GraphQL únicamente los datos de diagnóstico ya aprobados, con autorización de administrador y sin secretos, en `src/graphql/schema.graphql` y `src/graphql/resolvers/consulta.ts`.
- [ ] T051 [US4] Ejecutar las suites funcionales y de seguridad en serie, regenerar tipos y corregir fallos de CSRF, rate limit, recursos preservados o datos de prueba en `tests/seguridad.test.ts`, `tests/seguridad-login.test.ts`, `tests/seguridad-fuerza-bruta.test.ts` y `tests/integracion/`.

---

## Phase 6: User Story 3 - Administrar pedidos, catálogo y reportes (Priority: P2)

**Goal**: Migrar las capacidades administrativas restantes: pedidos, productos,
usuarios, reseñas y reportes, respetando los permisos existentes.

**Independent Test**: Con sesiones de roles apropiados consultar/actualizar
pedidos, administrar catálogo y usuarios, eliminar reseñas como administrador y
comparar todos los reportes con los servicios vigentes.

### Tests for User Story 3

> Escribir/adaptar y ejecutar primero las pruebas de cada capacidad administrativa.

- [ ] T052 [P] [US3] Adaptar primero las pruebas de listas/detalles y cambio de estado por GraphQL, añadiendo pruebas unitarias Zod para estados inválidos y `BAD_USER_INPUT`, y conservando no encontrado/permisos en `tests/pedidos.test.ts`, `tests/resolutores/pedido.test.ts` y `tests/integracion/pedidos-admin.test.ts`.
- [ ] T053 [P] [US3] Añadir primero pruebas unitarias de resolver para validación Zod/`BAD_USER_INPUT` y pruebas GraphQL de alta, edición y baja lógica de productos con permisos y conflictos en `tests/resolutores/producto.test.ts`, `tests/productos.test.ts` y `tests/integracion/productos-admin.test.ts`.
- [ ] T054 [P] [US3] Adaptar primero las pruebas de usuarios, cambio de rol/contraseña y prueba de conexión; añadir pruebas unitarias de validación Zod/`BAD_USER_INPUT` para cada mutación en `tests/resolutores/usuario.test.ts`, `tests/auth.test.ts` y `tests/integracion/usuarios-admin.test.ts`.
- [ ] T055 [P] [US3] Adaptar las pruebas de todos los reportes y comprobar que los campos existentes devuelven los datos de las cuatro tarjetas del resumen en `tests/reportes.test.ts` y `tests/integracion/reportes.test.ts`.
- [ ] T056 [P] [US3] Añadir primero pruebas unitarias Zod/`BAD_USER_INPUT` para el id de eliminación y pruebas de autorización para administrador, anónimo y otros roles en `tests/resolutores/resena.test.ts` y `tests/integracion/resenas.test.ts`.
- [ ] T057 [P] [US3] Completar los escenarios E2E del panel para pedidos, productos, usuarios y reportes; comprobar las cuatro tarjetas de resumen (facturación total, pedidos registrados, producto más vendido y unidades por tipo) en `e2e/panel-administracion.spec.ts`.
- [ ] T058 [P] [US3] Añadir una prueba de integración que cuente las consultas SQL al cargar pedidos con sus items para un pedido y para varios; demostrar que el conteo se mantiene constante y no crece por pedido o item en `tests/integracion/consultas-sql.test.ts`.

### Implementation for User Story 3

- [ ] T059 [US3] Implementar `pedidos` y `pedido` en `Query`, `cambiarEstadoPedido` en `Mutation` con Zod y traducción a `BAD_USER_INPUT`, y campos anidados en `Pedido`, delegando en `src/services/pedidos.service.ts`; respetar `data-model.md` para `Pedido.id`, `Pedido.mesa`, `Pedido.estado`, `Pedido.fecha de creación`, `PedidoItem.cantidad` y `PedidoItem.producto_id` en `src/graphql/schema.graphql`, `src/graphql/resolvers/consulta.ts`, `src/graphql/resolvers/mutacion.ts` y `src/graphql/resolvers/pedido.ts`.
- [ ] T060 [US3] Implementar `crearProducto`, `actualizarProducto` y `eliminarProducto` con Zod y `BAD_USER_INPUT` para entradas inválidas, y campos anidados en `Producto`, delegando en servicios existentes; respetar `data-model.md` para `Producto.id`, `Producto.nombre`, `Producto.tipo`, `Producto.variedad`, `Producto.tamaño`, `Producto.gramos`, `Producto.precio base`, `Producto.precio por gramo`, `Producto.descripcion` y `Producto.activo` en `src/graphql/schema.graphql`, `src/graphql/resolvers/mutacion.ts` y `src/graphql/resolvers/producto.ts`.
- [ ] T061 [US3] Implementar `usuarios` y sus mutaciones de actualización/contraseña/conexión con Zod y `BAD_USER_INPUT` para entradas inválidas, permisos de administrador y respuestas sin credenciales; respetar `data-model.md` para `Usuario.id`, `Usuario.username`, `Usuario.password`, `Usuario.rol`, `Usuario.nombre` y `Usuario.fecha de creación` en `src/graphql/schema.graphql`, `src/graphql/resolvers/consulta.ts`, `src/graphql/resolvers/mutacion.ts` y `src/graphql/resolvers/usuario.ts`.
- [ ] T062 [US3] Implementar los campos raíz de reportes en `Query` y los campos anidados en el resolver `Reporte`, delegando en `src/services/reportes.service.ts` y conservando filtros y agregaciones vigentes en `src/graphql/schema.graphql`, `src/graphql/resolvers/consulta.ts` y `src/graphql/resolvers/reporte.ts`.
- [ ] T063 [US3] Implementar `eliminarResena` con validación Zod del id y `BAD_USER_INPUT` ante entradas inválidas, exclusivamente para administradores y con `FORBIDDEN` para otros usuarios en `src/graphql/schema.graphql`, `src/graphql/resolvers/mutacion.ts` y `src/graphql/resolvers/resena.ts`.
- [ ] T064 [US3] Migrar las acciones administrativas restantes del panel a GraphQL; adjuntar `X-CSRF-Token` desde la cookie `csrf` a cada mutación protegida, cargar el resumen con una sola operación que seleccione `reporteFacturacion`, `reporteMasVendido` y `reporteCantidadVendida`, y conservar sus cuatro tarjetas, formularios, permisos y mensajes en `src/public/js/admin.js`.
- [ ] T065 [US3] Regenerar tipos y ejecutar las suites de pedidos, catálogo, usuarios, reportes y E2E del panel; corregir diferencias sin alterar `services/` ni debilitar expectativas en `src/graphql/tipos-generados.ts`, `tests/` y `e2e/panel-administracion.spec.ts`.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Retirar las rutas REST de negocio únicamente después de migrar sus
consumidores, cerrar la validación integral y actualizar los documentos.

- [ ] T066 Crear primero pruebas de que las rutas REST de negocio y `GET /api/csrf-token` ya no ejecutan operaciones, que salud/carga/uploads continúan disponibles, y que el verificador de seguridad acepta GraphQL sin ignorar los controles previos en `tests/integracion/rutas-retiradas.test.ts` y `tests/seguridad-estatica.test.ts`.
- [ ] T067 Eliminar los mounts REST de negocio y conservar solo salud, carga de imágenes y publicación de uploads en `src/app.ts` y `src/routes/`.
- [ ] T068 Retirar o actualizar helpers y verificaciones estáticas conforme a las pruebas previas de T066, conservando la intención de seguridad en `tests/helpers.ts` y `scripts/check-security.ts`.
- [ ] T069 Verificar `npm run codegen`, `npm run typecheck`, `npm test` y `npm run test:seguridad`, con los tests de integración serializados, sin `any` y con el esquema test-only aislado en `package.json`, `codegen.ts`, `vitest.config.ts` y `src/graphql/`.
- [ ] T070 Verificar los escenarios Playwright y el arranque documentado de Docker Compose sin modificar su configuración en `playwright.config.ts`, `e2e/` y `docker-compose.yml`.
- [ ] T071 Diseñar y ejecutar primero una prueba de consistencia documental que falle ante diferencias entre requisitos, contrato, tareas y guía para TDD, Zod, seguridad, login público, campos obligatorios de pedido y reseñas en `tests/documentacion/artefactos-graphql.test.cjs`.
- [ ] T072 Actualizar los artefactos de especificación, plan, modelo, contrato, investigación, matriz, guía y tareas solo después del fallo previo de T071, y ejecutar esa prueba en verde en `specs/002-migracion-graphql/spec.md`, `specs/002-migracion-graphql/plan.md`, `specs/002-migracion-graphql/data-model.md`, `specs/002-migracion-graphql/contracts/contrato-graphql.md`, `specs/002-migracion-graphql/research.md`, `specs/002-migracion-graphql/matriz-pruebas-migracion.md`, `specs/002-migracion-graphql/quickstart.md` y `specs/002-migracion-graphql/tasks.md`.
- [ ] T073 Auditar antes de cerrar que cada ciclo TDD, incluidos setup y documentación, enlaza en el PR el caso de prueba, el fallo previo y el resultado verde posterior; registrar y resolver cada ciclo sin evidencia en `specs/002-migracion-graphql/tasks.md` y el registro TDD del PR.
- [X] T074 Añadir primero pruebas que fallen para el límite de cuerpo GraphQL de 100 KB, la autorización independiente de ítems/producto de pedido y los límites predeterminados/máximos de listas en `tests/integracion/transporte-graphql.test.ts`, `tests/integracion/pedidos-publicos.test.ts`, `tests/integracion/seguridad-graphql.test.ts`, `tests/resolutores/consulta.test.ts` y `tests/resolutores/pedido.test.ts`.
- [X] T075 Implementar, guiado por las pruebas rojas, el límite HTTP GraphQL de 100 KB, la autorización de rol de personal en los resolvers de ítems/producto y `limite` predeterminado 50/máximo 100 para listas GraphQL, con SQL parametrizado y errores `BAD_USER_INPUT`; regenerar tipos desde SDL en `src/app.ts`, `src/graphql/schema.graphql`, `src/graphql/resolvers/`, `src/services/`, `src/graphql/tipos-generados.ts` y los tests relacionados.

---

## Dependencies & Execution Order

### Dependencias de fases

- **Setup (Phase 1)**: sin dependencias; habilita los runners, Codegen y E2E.
- **Foundational (Phase 2)**: depende de Setup y bloquea todas las historias.
- **US1 (Phase 3)** y **US4 (Phase 5)** dependen de Foundational. US1 incluye
  el login público y permite completar por sí sola el flujo de reseñas.
- **US2 (Phase 4)** depende de US1 para reutilizar `Mutation.login`; US4 y US2
  pueden diseñarse en paralelo, pero los cambios compartidos al SDL y
  `src/app.ts` deben integrarse en secuencia para evitar conflictos.
- **US3 (Phase 6)** depende de US2 para el flujo autenticado del panel y de
  US1 para los tipos/servicios públicos compartidos de pedidos, productos y
  reseñas.
- **Polish (Phase 7)** depende de las cuatro historias; las rutas REST se
  eliminan solo después de comprobar que clientes y pruebas ya no las usan.

### Dependencias TDD dentro de las historias

- En cada bloque, ejecutar primero las pruebas de la historia y confirmar el
  fallo pertinente; implementar después y repetir las pruebas focalizadas.
- T003–T006 incluyen la prueba previa en cada tarea y la ejecutan con el
  `node --test` disponible antes de modificar las configuraciones.
- T007→T008, T009→T010, T011→T012, T013→T014/T026/T036 y T015→T016.
- T017–T022→T023–T029; T031–T033→T034–T036; T038–T044→T045–T050;
  T052–T058→T059–T064.
- T066→T067–T068 y T071→T072. T073 audita todos los ciclos después de
  completar los cambios.
- Los cambios de esquema requieren regenerar Codegen antes de typecheck.
- Los tests de integración que comparten PostgreSQL y el rate limiter se
  ejecutan uno por uno, aunque sus archivos puedan prepararse en paralelo.
- La migración de clientes precede al retiro de sus rutas REST.

### Oportunidades de paralelismo

- Setup: configuración Vitest, Codegen y Playwright puede trabajarse en
  archivos separados; los cambios a `package.json` se integran de forma
  secuencial.
- US1: pruebas de catálogo, pedido y reseña están separadas por archivo y
  pueden prepararse en paralelo; la prueba de reseña cubre sesión, Zod y sus
  límites. Integrar SDL y ejecutar tests de DB en serie.
- US2/US4: pruebas E2E, tests de seguridad y pruebas de excepciones HTTP usan
  archivos distintos y pueden redactarse en paralelo; la integración final de
  `src/app.ts` es secuencial.
- US3: suites administrativas por pedidos, productos, usuarios, reportes y
  reseñas pueden prepararse paralelamente; ejecutar contra PostgreSQL en serie.
- No ejecutar en paralelo dos tareas que editen el mismo `schema.graphql`,
  `src/app.ts`, `tests/helpers.ts` o `src/public/js/admin.js`.

## Parallel Example: User Story 1

```text
Preparar en paralelo los archivos de pruebas, antes de implementar:
T017: catálogo público en tests/productos.test.ts y tests/integracion/catalogo.test.ts
T019: pedido público en tests/pedidos.test.ts y tests/integracion/pedidos-publicos.test.ts
T021: sesión y validación de reseñas en tests/resolutores/resena.test.ts y tests/integracion/resenas.test.ts
T022: login público y flujo de publicación en tests/auth.test.ts,
      tests/resolutores/usuario.test.ts y e2e/sitio-publico.spec.ts

Después, ejecutar esas suites serialmente contra la base compartida y completar
T023–T029, regenerando tipos tras cada cambio de SDL.
```

## Implementation Strategy

### MVP First (User Story 1)

1. Completar Setup y Foundational.
2. Implementar US1: catálogo, pedidos, login público y reseñas; probar el
   recorrido completo desde visitante hasta publicación autenticada.
3. Ejecutar el Independent Test de US1 y las pruebas funcionales migradas.
4. No retirar rutas REST antes de completar la migración de todos los
   consumidores en US2, US3 y US4.

### Entrega incremental

1. Setup + Foundational: servidor GraphQL y harness disponibles.
2. US1: catálogo, pedidos, login público y publicación autenticada de reseñas.
3. US2: autenticación del panel y consulta/cierre de sesión migrados.
4. US4: garantías de seguridad, test fixtures y excepciones HTTP preservadas.
5. US3: funciones administrativas restantes.
6. Polish: retirar rutas REST restantes y validar todas las suites y Compose.

## Notes

- Todas las tareas deben completarse con el formato de checkbox, ID secuencial,
  etiquetas aplicables y rutas de archivo.
- Cada tarea que implemente campos restringidos cita sus definiciones
  canónicas en `data-model.md` mediante la entidad y el campo correspondiente.
- Toda mutación con entrada usa Zod; las pruebas unitarias de sus resolvers
  verifican los valores límite y `BAD_USER_INPUT`.
- Ninguna prueba existente se elimina o debilita para hacer pasar la migración.
- Cada ciclo TDD registra en el PR un enlace al caso, el fallo esperado antes
  del cambio y el resultado en verde después de implementar.
- `docker-compose.yml`, `services/`, `middleware/sesion.ts` y el esquema
  persistente no deben cambiar como parte de esta migración.
