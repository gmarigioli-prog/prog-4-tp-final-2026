---

description: "Tareas para implementar la cola de pedidos a la barra"
---

# Tareas: Cola de pedidos a la barra

**Entrada**: Documentos de diseño de `specs/003-cola-pedidos-barra/`

**Prerrequisitos**: `plan.md`, `spec.md`, `research.md`, `data-model.md` y `contracts/contrato-graphql.md`

**Organización**: Tareas agrupadas por historia de usuario. Para cada comportamiento, primero se escriben y ejecutan las pruebas, se confirma el fallo esperado y después se implementa.

## Convenciones y alcance

- El proyecto ya cuenta con Express, Apollo, PostgreSQL, Vitest, SDL, Codegen y DataLoaders; no se requieren tareas de inicialización ni infraestructura fundacional.
- Los cambios de estado, consultas de pedidos y transacciones pertenecen a `src/services/pedidos.service.ts`; los resolvers autorizan, validan y delegan.
- No modificar ni debilitar pruebas existentes para obtener un resultado verde.
- La fuente canónica para las restricciones de estado es `data-model.md`, campo `Pedido.estado`.

## Fase 1: Preparación

**Propósito**: Reutilizar la estructura y herramientas existentes del proyecto.

No hay tareas de preparación: la aplicación, la base de datos y el entorno de pruebas ya están configurados.

---

## Fase 2: Fundamentos

**Propósito**: Habilitar trabajo independiente de las historias.

No hay cambios fundacionales requeridos por esta función. Cada historia comienza con pruebas enfocadas contra el sistema existente.

---

## Fase 3: Historia de usuario 1 - Consultar la cola de barra (Prioridad: P1, MVP)

**Objetivo**: Permitir al personal consultar la cola activa y a cualquier persona seguir por ID un pedido sin exponer datos del cliente.

**Prueba independiente**: Verificar acceso y orden de la cola para personal, rechazo de acceso no autorizado, seguimiento público de un pedido existente/inexistente y carga de 20 pedidos sin consultas SQL por cada ítem.

### Pruebas de la historia de usuario 1 — escribir y ejecutar antes de implementar

- [ ] T001 [P] [US1] Añadir pruebas de integración para seguimiento público, campos visibles, pedido inexistente y consulta de la cola activa en `tests/integracion/pedidos-publicos.test.ts`; ejecutarlas y confirmar los fallos esperados.
- [ ] T002 [P] [US1] Añadir pruebas de integración de autorización, orden cronológico, estados activos, campo `creadoEn` y rechazo con `BAD_USER_INPUT` al filtrar por estados terminales en `tests/integracion/pedidos-admin.test.ts`; ejecutarlas y confirmar los fallos esperados.
- [ ] T003 [P] [US1] Añadir una prueba E2E que compruebe que el panel consulta la cola y cambia estados válidos mediante GraphQL, sin llamar a `/api/pedidos`, en `e2e/panel-administracion.spec.ts`; ejecutarla y confirmar el fallo antes de modificar el cliente.
- [ ] T004 [P] [US1] Añadir prueba de conteo SQL para 20 pedidos con sus ítems y productos en `tests/integracion/consultas-sql.test.ts`; ejecutarla y confirmar si las consultas crecen por ítem.
- [ ] T005 [P] [US1] Añadir pruebas para el mapeo transaccional e idempotente de estados existentes, rollback ante valores desconocidos y estado inicial de pedidos nuevos en `tests/pedidos.test.ts`; ejecutarlas y confirmar los fallos esperados. Las expectativas de estado corresponden a `data-model.md`, `Pedido.estado`.

### Implementación de la historia de usuario 1

- [X] T006 [US1] Implementar y conectar la migración transaccional e idempotente de estados históricos, con error explícito y rollback ante valores no reconocidos, en `src/inicializar.ts` y el mecanismo de inicialización existente. Aplicar las restricciones canónicas de `data-model.md`, `Pedido.estado`.
- [X] T007 [US1] Actualizar los servicios para crear pedidos en estado `PENDIENTE` y consultar la cola activa en orden de creación con los filtros acordados en `src/services/pedidos.service.ts`. Aplicar las restricciones canónicas de `data-model.md`, `Pedido.estado`.
- [X] T008 [US1] Extender el SDL con los estados y las firmas de consultas acordadas en `src/graphql/schema.graphql`, regenerar los tipos con `npm run codegen` y verificar el tipado estricto.
- [X] T009 [US1] Implementar los resolvers de consulta para autorización de la cola y seguimiento público sin datos de cliente en `src/graphql/resolvers/consulta.ts` y `src/graphql/resolvers/pedido.ts`; delegar en servicios y loaders existentes.
- [ ] T010 [US1] Ajustar únicamente si T004 lo requiere la carga agrupada por solicitud de pedidos, ítems y productos en `src/graphql/loaders.ts`; volver a ejecutar la prueba de conteo SQL y comprobar el criterio de `quickstart.md`.
**Punto de control**: Las consultas públicas y operativas cumplen sus permisos y formas de respuesta; los estados antiguos se conservan mediante el mapeo acordado y el conteo SQL satisface el criterio de rendimiento.

---

## Fase 4: Historia de usuario 2 - Actualizar el estado del pedido (Prioridad: P1)

**Objetivo**: Permitir al personal autorizado realizar únicamente las transiciones válidas, con persistencia atómica y errores GraphQL estables.

**Prueba independiente**: Cubrir la matriz de transiciones, rechazo de entradas y cambios inválidos, autorización, pedido inexistente y dos cambios concurrentes sobre el mismo pedido.

### Pruebas de la historia de usuario 2 — escribir y ejecutar antes de implementar

- [ ] T012 [P] [US2] Añadir pruebas funcionales para la secuencia completa permitida, cancelar desde pendiente y consultar el estado persistido en `tests/pedidos.test.ts`; ejecutarlas y confirmar los fallos esperados.
- [ ] T013 [P] [US2] Añadir pruebas de integración contra PostgreSQL para `cambiarEstadoPedido`, la matriz completa de transiciones inválidas sin cambios persistidos, roles autorizados/no autorizados, falta de sesión, `BAD_USER_INPUT`, `NOT_FOUND` y rechazo del segundo cambio concurrente inválido en `tests/integracion/pedidos-admin.test.ts`. Añadir también pruebas de seguridad para CSRF ausente/inválido y rechazo de la mutación por GET; ejecutarlas y confirmar los fallos esperados.
- [X] T014 [P] [US2] Añadir pruebas unitarias del resolver para validar con Zod el estado objetivo y delegar correctamente al servicio en `tests/resolutores/pedido.test.ts`; ejecutarlas y confirmar los fallos esperados.

### Implementación de la historia de usuario 2

- [X] T015 [US2] Implementar en `src/services/pedidos.service.ts` la validación y persistencia atómica de transiciones mediante transacción y bloqueo de fila; distinguir transición inválida de pedido inexistente. Aplicar las restricciones canónicas de `data-model.md`, `Pedido.estado`.
- [X] T016 [US2] Añadir al SDL la mutación `cambiarEstadoPedido` con estado objetivo validable por Zod en `src/graphql/schema.graphql`, regenerar tipos con `npm run codegen` y comprobar que la firma coincide con `contracts/contrato-graphql.md`.
- [X] T017 [US2] Implementar el resolver de `cambiarEstadoPedido` en `src/graphql/resolvers/mutacion.ts`: validar con Zod, exigir rol autorizado, delegar al servicio y mapear errores a `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED` o `FORBIDDEN` según corresponda.
- [X] T018 [US2] Migrar la carga y actualización de la cola del panel a consultas y mutaciones GraphQL, mostrando estados canónicos y ofreciendo solo transiciones permitidas, en `src/public/js/admin.js`.

**Punto de control**: Cada transición permitida devuelve el estado persistido; las transiciones inválidas no modifican el pedido y los errores conservan sus códigos estables.

---

## Fase 5: Pulido y validación transversal

**Propósito**: Verificar contratos, tipado, seguridad y documentación sin ampliar el alcance funcional.

- [X] T019 Actualizar los escenarios y comandos de validación de la función en `specs/003-cola-pedidos-barra/quickstart.md` para reflejar los tests implementados y su ejecución serial cuando comparten estado.
- [ ] T020 Ejecutar la validación de `specs/003-cola-pedidos-barra/quickstart.md`, `npm run codegen`, `npm run typecheck`, las suites de pedidos afectadas y `npm run test:seguridad`; corregir solo regresiones causadas por esta función.

---

## Dependencias y orden de ejecución

### Dependencias entre fases

- **Preparación y fundamentos**: no requieren cambios; se aprovecha la infraestructura actual.
- **US1**: independiente de otras historias y constituye el MVP.
- **US2**: se implementa después de US1 porque comparte el estado y el SDL/servicio de pedidos, y depende de la consulta del estado persistido para verificar su resultado.
- **Pulido**: depende de completar US1 y US2.

### Dependencias dentro de las historias

- En US1, T001–T005 deben escribirse y ejecutarse antes de T006–T010. T006 y T007 cambian persistencia/servicios; T008 define el contrato y genera tipos antes de T009. T010 se hace solo si la prueba de rendimiento evidencia que los loaders actuales no satisfacen el criterio.
- En US2, T012–T014 deben escribirse y ejecutarse antes de T015–T017. T015 implementa la regla de dominio; T016 define y genera la firma antes de T017.
- T018 depende de T003 y de completar T017, porque la interfaz del panel usa la mutación de estado. T019–T020 requieren ambas historias completas.

### Oportunidades paralelas

- Se pueden trabajar en paralelo T001–T005, pues corresponden a archivos de prueba distintos.
- Se pueden trabajar en paralelo T012–T014, pues corresponden a archivos de prueba distintos.
- Las tareas de implementación que modifican el mismo SDL, servicio o archivo de pruebas no deben ejecutarse simultáneamente.

## Ejemplo de ejecución paralela

```text
US1, fase roja:
  T001: pruebas de seguimiento público en tests/integracion/pedidos-publicos.test.ts
  T002: pruebas de cola/autorización en tests/integracion/pedidos-admin.test.ts
  T003: E2E de cola GraphQL en e2e/panel-administracion.spec.ts
  T004: conteo SQL en tests/integracion/consultas-sql.test.ts
  T005: migración y estado inicial en tests/pedidos.test.ts

US2, fase roja:
  T012: transiciones y estado persistido en tests/pedidos.test.ts
  T014: validación del resolver en tests/resolutores/pedido.test.ts
```

## Estrategia de implementación

### MVP

1. Ejecutar T001–T005 y confirmar sus fallos antes de cambiar producción.
2. Completar T006–T010 y validar la cola/seguimiento de forma independiente.
3. Detenerse en el punto de control de US1 para verificar el MVP.

### Entrega incremental

1. Entregar US1 con la consulta de cola y el seguimiento por ID.
2. Escribir primero T012–T014 y confirmar los fallos.
3. Implementar US2 y verificar transiciones, autorización y concurrencia.
4. Completar T018–T020 antes de considerar terminada la función.
