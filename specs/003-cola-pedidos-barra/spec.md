# Feature Specification: Cola de pedidos a la barra

**Feature Branch**: `003-cola-pedidos-barra`

**Created**: 2026-12-20

**Status**: Draft

**Input**: User description: "Necesito un sistema que registre la cola de pedidos a la barra en el sistema y su estado actual (Pendiente, en preparación, listo, entregado). Solo el personal autorizado puede cambiar el estado registrado de un pedido. Un pedido en estado pendiente debe poder ser cancelado. Una transición valida devuelve un error"

## Clarifications

### Session 2026-12-20

- Q: ¿Qué roles deben estar autorizados para cambiar estados y cancelar pedidos de la cola? → A: Todo el personal: `admin`, `barista` y `mozo`.
- Q: ¿Cómo deben tratarse los pedidos existentes cuando se incorporen los nuevos nombres de estado? → A: Mapear `abierto` a `PENDIENTE`, `preparando` a `EN_PREPARACION`, `listo` a `LISTO` y `entregado` a `ENTREGADO`.
- Q: ¿Qué error deben devolver las transiciones de estado no permitidas? → A: `BAD_USER_INPUT`.
- Q: ¿Qué ocurre si se filtra la cola por `ENTREGADO` o `CANCELADO`? → A: `pedidos` solo representa la cola activa y devuelve `BAD_USER_INPUT` para estados terminales.
- Q: ¿Qué información debe incluir la cola para ubicar los pedidos en el tiempo? → A: Debe incluir el momento de creación como `creadoEn`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consultar la cola de barra (Priority: P1)

El personal consulta los pedidos activos de la barra y ve, para cada pedido, su
identificador, contenido, total, momento de creación y estado actual. Un cliente
que conoce el identificador de su pedido puede consultar su estado sin iniciar
sesión.

**Why this priority**: La cola visible permite al personal organizar la
preparación y al cliente seguir el progreso de su pedido.

**Independent Test**: Crear pedidos, consultar la cola con una cuenta del
personal y consultar el estado de uno de ellos por identificador sin sesión.

**Acceptance Scenarios**:

1. **Given** que hay pedidos pendientes y en preparación, **When** personal
   autorizado consulta la cola, **Then** recibe los pedidos activos en orden
   de creación, con su estado y contenido actualizados.
2. **Given** una persona sin sesión o con rol `cliente`, **When** intenta
   consultar la cola operativa, **Then** recibe un error de acceso y no obtiene
   la lista de pedidos.
3. **Given** un pedido existente, **When** un cliente consulta su estado por
   identificador sin sesión, **Then** recibe el estado actual, sus ítems y el
   total.
4. **Given** un identificador de pedido inexistente, **When** se consulta,
   **Then** la operación informa que el pedido no existe y no devuelve datos
   de otro pedido.

---

### User Story 2 - Actualizar el estado del pedido (Priority: P1)

El personal autorizado actualiza el estado de un pedido conforme avanza por la
barra. Los clientes y el personal sin permiso de operación no pueden cambiar
el estado.

**Why this priority**: Registrar cada avance evita que la barra y el resto del
personal trabajen con información contradictoria.

**Independent Test**: Probar cada transición permitida con una cuenta
autorizada y repetir los intentos con una cuenta no autorizada y sin sesión.

**Acceptance Scenarios**:

1. **Given** un pedido pendiente y personal autorizado, **When** lo cambia a
   en preparación, **Then** el cambio se guarda y la consulta posterior
   devuelve el nuevo estado.
2. **Given** un pedido en preparación, **When** el personal lo marca listo,
   **Then** el estado queda listo.
3. **Given** un pedido listo, **When** el personal lo marca entregado,
   **Then** el estado queda entregado y deja de aparecer en la cola activa.
4. **Given** un pedido pendiente, **When** el personal autorizado lo cancela,
   **Then** el estado queda cancelado y deja de aparecer en la cola activa.
5. **Given** un usuario sin sesión o sin rol autorizado, **When** intenta
   cambiar el estado, **Then** la operación se rechaza y el estado permanece
   sin cambios.
6. **Given** un pedido en un estado distinto de pendiente, **When** se intenta
   cancelarlo, **Then** la operación se rechaza y el estado permanece sin
   cambios.

### Edge Cases

- Un pedido entregado o cancelado no vuelve a un estado activo.
- No se permite saltar estados, retroceder ni repetir el estado actual como si
  fuera una transición nueva.
- Dos cambios concurrentes sobre el mismo pedido no deben sobrescribir
  silenciosamente un estado ya actualizado; el segundo cambio se rechaza si
  ya no es válido para el estado vigente.
- Un pedido inexistente no puede incorporarse a la cola ni cambiar de estado.
- El texto de estado debe ser uno de los valores definidos por esta función;
  valores desconocidos se rechazan.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Cada pedido nuevo aceptado debe incorporarse a la cola con estado
  `PENDIENTE`.
- **FR-002**: Solo los roles `admin`, `barista` y `mozo` pueden consultar la
  cola activa, que incluye los pedidos `PENDIENTE`, `EN_PREPARACION` y `LISTO`,
  ordenados desde el más antiguo al más reciente, con identificador,
  productos, cantidades, total, estado y momento de creación (`creadoEn`).
  Si se solicita un estado distinto de los tres estados activos, la consulta
  devuelve `BAD_USER_INPUT`.
- **FR-003**: Una persona que conoce el identificador puede consultar el
  estado, los ítems y el total de un pedido sin iniciar sesión. La consulta no
  permite modificarlo ni devuelve datos de cliente.
- **FR-004**: Solo los roles `admin`, `barista` y `mozo` pueden cambiar el
  estado de pedidos. Los usuarios sin sesión y el rol `cliente` reciben un
  error de acceso estable y el pedido conserva su estado.
- **FR-005**: Las únicas transiciones ordinarias permitidas son
  `PENDIENTE` → `EN_PREPARACION` → `LISTO` → `ENTREGADO`.
- **FR-006**: Un pedido puede cambiar de `PENDIENTE` a `CANCELADO`; no puede
  cancelarse desde otro estado. `ENTREGADO` y `CANCELADO` son estados
  terminales.
- **FR-007**: Una transición válida se persiste y devuelve el pedido con su
  nuevo estado. Una transición inválida devuelve un error de entrada
  `BAD_USER_INPUT`; un pedido inexistente produce `NOT_FOUND`. Los errores no
  alteran el pedido.
- **FR-008**: Las consultas de cola y de seguimiento reflejan el estado
  persistido más reciente y no exponen credenciales ni datos de sesión.
- **FR-009**: La funcionalidad conserva los datos y reglas vigentes de los
  pedidos —incluidos sus productos, cantidades y total calculado— salvo el
  estado inicial y las transiciones especificadas aquí.
- **FR-010**: Cada comportamiento nuevo o modificado debe contar con una
  prueba automatizada escrita y ejecutada antes de su implementación; las
  pruebas funcionales y de seguridad existentes mantienen sus aserciones.
- **FR-011**: Al incorporar estos estados, los pedidos existentes conservan
  su estado y se mapean así: `abierto` a `PENDIENTE`, `preparando` a
  `EN_PREPARACION`, `listo` a `LISTO` y `entregado` a `ENTREGADO`.
- **FR-012**: El filtro opcional de la cola solo admite `PENDIENTE`,
  `EN_PREPARACION` y `LISTO`. Solicitar `ENTREGADO`, `CANCELADO` o un estado
  desconocido devuelve `BAD_USER_INPUT`.

### Key Entities

- **Pedido de barra**: pedido existente con identificador, productos,
  cantidades, total, fecha de creación y estado vigente.
- **Estado del pedido**: etapa de preparación: `PENDIENTE`,
  `EN_PREPARACION`, `LISTO`, `ENTREGADO` o `CANCELADO`.
- **Personal autorizado**: identidad autenticada con un rol del personal que
  puede operar la cola.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100 % de las transiciones definidas en FR-005 y FR-006 se
  acepta para personal autorizado y devuelve el nuevo estado persistido.
- **SC-002**: El 100 % de las transiciones fuera de la matriz permitida se
  rechaza sin modificar el estado del pedido.
- **SC-003**: Ningún intento de cambio realizado sin sesión o con un rol no
  autorizado modifica el estado.
- **SC-004**: La consulta por identificador muestra el estado actual de un
  pedido existente y señala como inexistente todo identificador que no
  corresponda a un pedido.

## Assumptions

- Los roles `admin`, `barista` y `mozo` están autorizados para operar la cola;
  `cliente` y personas sin sesión no pueden hacerlo.
- Los estados indicados se representan como `PENDIENTE`, `EN_PREPARACION`,
  `LISTO` y `ENTREGADO`; `CANCELADO` se agrega como estado terminal necesario
  para registrar la cancelación permitida.
- La cola activa no muestra pedidos entregados o cancelados. El seguimiento
  por identificador puede seguir mostrando el estado terminal.
- El seguimiento público por identificador muestra estado, ítems y total; no
  expone datos del cliente.
- Los pedidos existentes usan los estados `abierto`, `preparando`, `listo` o
  `entregado` y se convierten a sus equivalentes definidos en FR-011.
- La función se incorpora al sistema actual de pedidos y reutiliza su
  autenticación, sin cambiar los productos ni el cálculo del total.
