# Feature Specification: Migración completa a GraphQL

**Feature Branch**: `001-migracion-graphql`

**Created**: 2026-12-17

**Status**: Draft

**Input**: Reemplazar la API REST por una API GraphQL y migrar el sitio y el
panel de administración. Conservar la base de datos, reglas de negocio,
`services/`, `middleware/sesion.ts`, cookie de sesión, `GET /api/salud`,
Docker Compose y la ruta de subida de imágenes. Migrar las pruebas funcionales
y de seguridad, preservando sus funciones y cobertura. Eliminar las rutas REST
restantes y trasladar sus operaciones a `POST /graphql`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consultar el menú y realizar pedidos (Priority: P1)

Como visitante de Cafetería Origen, quiero consultar y filtrar el menú, armar
un pedido y dejar una reseña para completar las mismas tareas que ofrece el
sitio actual.

**Why this priority**: Es el flujo público principal y debe continuar
funcionando durante el cambio de la API.

**Independent Test**: Desde el sitio público, consultar productos, aplicar
filtros, crear un pedido con varios productos y cantidades, comprobar el total
y consultar o crear reseñas.

**Acceptance Scenarios**:

1. **Given** que el sitio está disponible, **When** un visitante abre el menú
   y filtra por tipo, variedad u otro criterio existente, **Then** ve los
   mismos productos, precios y resultados que antes de la migración.
2. **Given** que el visitante agregó productos al carrito, **When** confirma
   el pedido, **Then** el pedido se guarda con los productos, cantidades,
   estado y total calculado según las reglas de negocio existentes.
3. **Given** un pedido existente, **When** el visitante o personal consulta
   las vistas que le corresponden, **Then** se presentan los detalles y estados
   que ofrecía la aplicación actual.
4. **Given** las reseñas existentes, **When** un visitante las consulta o
   envía una nueva, **Then** la lista y el resultado conservan su
   comportamiento actual.

---

### User Story 2 - Iniciar sesión y operar el panel (Priority: P1)

Como integrante del personal o administrador, quiero iniciar y cerrar sesión
y usar las funciones autorizadas del panel sin perder información ni controles
de acceso.

**Why this priority**: El panel reúne operaciones administrativas y datos de
pedidos; su disponibilidad y autorización son esenciales.

**Independent Test**: Iniciar sesión con cuentas de distintos roles, comprobar
la sesión, abrir el panel según permisos y ejecutar las tareas administrativas
habilitadas para cada rol.

**Acceptance Scenarios**:

1. **Given** credenciales válidas o inválidas, **When** un usuario intenta
   iniciar sesión, **Then** obtiene el resultado y los mensajes de autenticación
   cubiertos por el comportamiento funcional y las pruebas de seguridad
   existentes.
2. **Given** una sesión activa, **When** el usuario consulta su identidad,
   cierra sesión o vuelve a consultar después de cerrar sesión, **Then** la
   cookie y la sesión conservan el ciclo de vida y los controles actuales.
3. **Given** un usuario con permisos suficientes, **When** accede a las
   funciones administrativas, **Then** puede consultar reportes, pedidos,
   usuarios y productos, y efectuar las acciones que ya están disponibles
   según su rol.
4. **Given** un usuario sin el rol requerido, **When** intenta una operación
   administrativa, **Then** la operación es rechazada y no produce cambios.

---

### User Story 3 - Migrar y verificar la API sin perder capacidades (Priority: P1)

Como responsable del proyecto, quiero que las capacidades de la API y las
comprobaciones funcionales y de seguridad sigan disponibles después de retirar
las rutas REST, con excepciones explícitas para los servicios que deben
conservar su ruta actual.

**Why this priority**: El cambio se considera completo solo si los clientes,
pruebas y medidas de seguridad usan el nuevo contrato sin perder capacidades
ni alterar las excepciones requeridas.

**Independent Test**: Ejecutar los recorridos funcionales y de seguridad
migrados; comprobar que las operaciones de negocio usan el nuevo contrato,
que las antiguas rutas REST ya no atienden esas operaciones y que la ruta de
salud y la subida de imágenes siguen funcionando.

**Acceptance Scenarios**:

1. **Given** cualquiera de las operaciones API existentes que no fue exceptuada,
   **When** el sitio, el panel o las pruebas la ejecutan, **Then** se resuelve
   mediante `POST /graphql` y conserva el resultado funcional esperado.
2. **Given** una ruta REST anterior que no se conserva expresamente, **When**
   un cliente intenta usarla, **Then** ya no ejecuta la operación migrada.
3. **Given** una solicitud a `GET /api/salud` o a la ruta de subida de imágenes,
   **When** se usa como antes, **Then** mantiene su respuesta y función.
4. **Given** el entorno de pruebas, **When** comienza una prueba E2E, **Then**
   puede reiniciar y cargar los datos de prueba deterministas; **Given** un
   entorno distinto de pruebas, **When** se inspecciona el esquema o se
   intenta invocar esas operaciones, **Then** no están disponibles.
5. **Given** los casos funcionales y de seguridad existentes, **When** se
   ejecutan contra la aplicación migrada, **Then** todos siguen verificando
   sus escenarios y resultados equivalentes, incluidas autenticación,
   autorización, validación, sesión, CSRF, errores y subida segura de imágenes.

### Edge Cases

- Una operación recibe entradas inválidas, incompletas, fuera de rango o con
  identificadores inexistentes.
- Una solicitud no tiene sesión, presenta una cookie inválida o no aporta la
  protección CSRF requerida para una mutación.
- Un usuario autenticado intenta una operación que requiere otro rol.
- Una operación consulta un pedido inexistente o productos que ya no están
  disponibles.
- Se solicitan resultados vacíos, filtros combinados o reportes sin ventas.
- Se produce un error de servicio o de base de datos; la respuesta no revela
  detalles internos y no aparenta un resultado exitoso.
- La consulta excede los límites de seguridad establecidos para complejidad,
  profundidad o alias.
- La subida presenta contenido base64 inválido, formato no permitido, firma de
  archivo incompatible o tamaño superior al límite actual.
- El esquema de producción intenta exponer operaciones exclusivas del entorno
  de pruebas.
- Se solicitan páginas estáticas o imágenes cargadas previamente después de
  retirar las rutas REST de negocio.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La aplicación MUST conservar las capacidades actuales de consulta
  del catálogo, filtros, variedades, detalles de productos y precios.
- **FR-002**: La aplicación MUST conservar la creación, consulta y listado de
  pedidos, el filtrado actual, el cambio de estado y el cálculo de totales.
- **FR-003**: La aplicación MUST conservar el inicio y cierre de sesión, la
  consulta de la identidad actual, la cookie y el comportamiento de sesión.
- **FR-004**: La aplicación MUST conservar la consulta, creación y eliminación
  de reseñas según las funciones y permisos existentes.
- **FR-005**: La aplicación MUST conservar los reportes de facturación,
  cantidad vendida por tipo, producto más vendido, ticket promedio y ventas
  por variedad.
- **FR-006**: La aplicación MUST conservar las operaciones administrativas
  existentes para usuarios, productos, contraseñas, prueba de conexión y
  diagnóstico, respetando los permisos definidos para cada operación.
- **FR-007**: El sitio público y el panel MUST ofrecer las mismas funciones y
  resultados que antes de la migración, y MUST dejar de depender de las rutas
  REST de negocio.
- **FR-008**: Las operaciones API anteriores MUST estar disponibles mediante
  `POST /graphql`, excepto `GET /api/salud` y la ruta de subida de imágenes,
  que MUST conservar sus direcciones y comportamiento actuales.
- **FR-009**: Las rutas REST de negocio no exceptuadas MUST dejar de ejecutar
  operaciones después de la migración. La distribución estática del sitio y
  de las imágenes subidas MUST seguir disponible.
- **FR-010**: La migración MUST conservar la base de datos, las reglas de
  negocio, la capa de servicios, el middleware de sesión, la cookie, Docker
  Compose y el funcionamiento de la aplicación con el procedimiento de
  arranque documentado.
- **FR-011**: La subida de imágenes MUST mantener la autorización, validaciones,
  límites y resultado que comprueban las pruebas existentes, además de
  conservar el acceso a las imágenes ya cargadas.
- **FR-012**: Las pruebas funcionales y de seguridad MUST migrar sus
  interacciones con la API y conservar sus escenarios, aserciones y propósito.
  Las comprobaciones de las excepciones solicitadas MUST seguir probando esas
  rutas conservadas. No se pueden retirar ni debilitar casos para hacer pasar
  la migración.
- **FR-013**: La protección contra falsificación de solicitudes MUST
  mantenerse para las operaciones que modifican datos, aunque se retire la
  ruta REST que actualmente entrega el token.
- **FR-014**: Las operaciones de reinicio y carga de datos E2E MUST estar
  disponibles únicamente en el entorno de pruebas y MUST estar ausentes del
  esquema y comportamiento de producción.
- **FR-015**: Los fallos de autenticación, autorización, validación y ejecución
  MUST presentarse con resultados comprensibles para el cliente, sin divulgar
  información interna ni ocultar errores como respuestas exitosas.
- **FR-016**: La implementación MUST cumplir las restricciones técnicas y de
  proceso vigentes en la constitución del proyecto, incluidas TDD y la
  preservación de nombres y artefactos en español.

### Key Entities *(include if feature involves data)*

- **Producto**: elemento del catálogo con tipo, variedad, descripción,
  presentación y precio calculado según las reglas existentes.
- **Pedido**: compra con mesa o modalidad de retiro, cliente, estado, fecha,
  productos, cantidades y total.
- **Reseña**: comentario de un autor con texto, calificación y fecha.
- **Usuario y sesión**: identidad, rol y estado de autenticación necesarios
  para controlar las operaciones autorizadas.
- **Reporte**: agregados de facturación, ventas y productos calculados a partir
  de los datos existentes.
- **Imagen subida**: archivo de imagen asociado a una operación administrativa,
  con nombre público y contenido validado.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100 % de las funciones de negocio disponibles antes de la
  migración puede completarse desde el sitio o panel migrado con resultados
  equivalentes.
- **SC-002**: El 100 % de los escenarios funcionales existentes y de seguridad
  migrados conserva una prueba automatizada y pasa con las aserciones
  equivalentes.
- **SC-003**: El 100 % de las operaciones API no exceptuadas funciona mediante
  el nuevo contrato; ninguna ruta REST de negocio retirada ejecuta esas
  operaciones.
- **SC-004**: `GET /api/salud`, la ruta de subida de imágenes y la consulta de
  imágenes existentes conservan el 100 % de las funciones cubiertas
  actualmente.
- **SC-005**: Ninguna operación exclusiva de pruebas aparece disponible en
  producción, y todas las operaciones requeridas para preparar E2E funcionan
  en el entorno de pruebas.
- **SC-006**: Usuarios y personal completan los recorridos públicos y
  administrativos cubiertos por las pruebas sin pérdida de tareas, datos,
  permisos o información presentada.

## Assumptions

- Las únicas rutas REST de aplicación que permanecen son `GET /api/salud` y
  la ruta actual de subida de imágenes. La ruta estática `/uploads/...` se
  conserva para acceder a las imágenes; no es una operación REST de negocio.
- El token CSRF y el diagnóstico conservan sus funciones, pero migran junto
  con el resto de las operaciones no exceptuadas al nuevo contrato.
- Las funciones y reglas de autorización esperadas se determinan mediante el
  comportamiento funcional y las expectativas de las pruebas de seguridad
  existentes; la migración no convierte una vulnerabilidad intencional en
  comportamiento aceptado.
- Las restricciones técnicas detalladas de GraphQL, TypeScript, validación,
  generación de tipos, estructura y dependencias se especifican en la
  constitución vigente y rigen la planificación e implementación de esta
  funcionalidad.
- El conjunto actual de datos de pruebas puede cargarse de manera determinista
  sin alterar los datos persistentes de producción.
