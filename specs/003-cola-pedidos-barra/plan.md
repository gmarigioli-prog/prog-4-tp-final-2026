# Implementation Plan: Cola de pedidos a la barra

**Branch**: `003-cola-pedidos-barra` | **Date**: 2026-12-20 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-cola-pedidos-barra/spec.md`

## Summary

Ampliar la API GraphQL de pedidos para consultar la cola de trabajo, seguir un
pedido por identificador y permitir que `admin`, `barista` y `mozo` actualicen
su estado mediante transiciones válidas. El panel de administración consume la
cola mediante este contrato GraphQL. Las transiciones inválidas deben devolver
`BAD_USER_INPUT`; los pedidos inexistentes, `NOT_FOUND`. Los estados
persistidos se normalizan desde los valores actuales, y la validación y
actualización de estado se mantiene en `services/`, no en los resolvers.

## Technical Context

**Language/Version**: TypeScript 5.7.2, Node.js `>=20`, configuración `strict`.

**Primary Dependencies**: Apollo Server 4.13.0, Express 4.19.2, GraphQL 16.15.0,
Zod 4.1.12, DataLoader 2.2.3; versiones fijadas en `package.json`.

**Storage**: PostgreSQL 16; reutilizar `pedidos` y `pedido_items`. La columna
`estado` es texto y no requiere crear tablas.

**Testing**: Vitest 3.2.4, Supertest 7.1.4 y Playwright Test 1.58.2. Pruebas
unitarias de resolvers/servicios e integración HTTP contra PostgreSQL; ejecutar
las pruebas que comparten estado en serie. Los cambios siguen TDD estricto.

**Target Platform**: Aplicación web Express ejecutada en Docker Compose sobre
PostgreSQL; desarrollo en Windows y Linux.

**Project Type**: Aplicación web monolítica con API GraphQL y frontend estático.

**Performance Goals**: La consulta de 20 pedidos con sus ítems y productos no
debe ejecutar una consulta SQL por cada ítem. No se establece un objetivo nuevo
de latencia.

**Constraints**: `POST /graphql` es el transporte de negocio existente; no
aceptar mutaciones por GET. Conservar sesión, cookies y protección CSRF. Solo
`admin`, `barista` y `mozo` pueden consultar la cola y mutar estados; el
seguimiento por identificador es público y no revela datos del cliente. Toda
mutación valida entradas con Zod; transiciones no permitidas producen
`BAD_USER_INPUT`. SQL parametrizado; resolvers delgados y sin `any`.
El filtro de la cola se limita a `PENDIENTE`, `EN_PREPARACION` y `LISTO`;
solicitar un estado terminal o desconocido produce `BAD_USER_INPUT`.
`npm run codegen` debe regenerar los tipos después de cambios en SDL. No
agregar tablas ni cambiar productos o cálculo de totales.

**Scale/Scope**: Cola de una cafetería y pedidos almacenados en las tablas
existentes. El caso de rendimiento de aceptación cubre 20 pedidos con ítems.
No se introducen nuevos sistemas externos ni nuevos roles.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate | Resultado | Evidencia / control |
|---|---|---|
| Compatibilidad del comportamiento | PASS | Se conserva creación, contenido y total de pedidos; se incorpora explícitamente el nuevo estado inicial y su ciclo de vida. |
| GraphQL como intermediario | PASS | Las operaciones de cola, seguimiento y cambio de estado se exponen en el SDL existente bajo `POST /graphql`. |
| TDD y pruebas como contratos | PASS | Cada cambio de SDL, servicio, resolver, inicialización o cliente tendrá una prueba roja previa y resultado verde registrado. |
| Paridad de seguridad | PASS | Autorización en consultas y mutación, CSRF, Zod, códigos de error estables y normalización de errores internos. |
| Reutilización de servicios | PASS | La transición y su persistencia pertenecen a `pedidos.service.ts`; el resolver valida/autoriza y delega. |
| Tipado y Codegen | PASS | SDL como fuente de verdad; regenerar tipos y validar `strict`/ausencia de `any`. |
| Persistencia existente | PASS | Reusar tablas actuales; mapear estados existentes de forma idempotente y transaccional, sin modificar estructura de tablas. |
| Docker Compose | PASS | La función se valida en el servicio de aplicación y base existentes; no requiere servicios nuevos. |

No se identifican violaciones constitucionales.

## Phase 0: Outline & Research

Las decisiones y evidencia local están en [research.md](research.md):

- El SDL ya define `Query.pedidos`, `Query.pedido` y el modelo `Pedido`; falta
  el filtro por estado y `Mutation.cambiarEstadoPedido`.
- `pedidos.service.ts` crea actualmente pedidos con estado `abierto` y permite
  actualizar cualquier texto en `cambiarEstado`; se requiere sustituir ese
  comportamiento por una máquina de estados validada.
- El acceso a PostgreSQL expone el pool, pero no ofrece un helper transaccional;
  la transición concurrente se implementará de forma atómica en el servicio.
- Los pedidos existentes se normalizan mediante una migración idempotente de
  los cuatro valores acordados. Valores desconocidos no deben convertirse
  silenciosamente a un estado activo.
- El contexto crea DataLoaders por solicitud para agrupar la carga de ítems y
  productos.

## Phase 1: Design & Contracts

- [Modelo de datos](data-model.md): estados, roles, transición, campos públicos
  y correspondencia de estados persistidos.
- [Contrato GraphQL](contracts/contrato-graphql.md): firma y acceso de las
  consultas y mutación, errores estables y CSRF.
- [Guía de validación](quickstart.md): pasos para probar migración, consultas,
  autorización, transición y código generado.
- El cambio de los nombres persistidos de estado es explícito y acotado: no
  cambia las columnas ni la regla de cálculo de pedidos.

### Post-Design Constitution Check

| Gate | Resultado | Validación de diseño |
|---|---|---|
| Comportamiento especificado | PASS | Se cubren cola activa, seguimiento público, estados iniciales, transiciones ordinarias, cancelación y terminales. |
| Acceso por operación/campo | PASS | Lista y mutación exigen rol interno; el seguimiento usa una proyección sin datos de cliente. |
| Validación y errores | PASS | Estado objetivo y transición se validan; `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED` y `FORBIDDEN` se prueban. |
| Consistencia concurrente | PASS | Lectura, validación y actualización se ejecutan en una transacción con bloqueo de la fila del pedido. |
| SQL y rendimiento | PASS | Parámetros para datos; DataLoaders existentes por solicitud y prueba de conteo SQL con 20 pedidos. |
| TDD y Codegen | PASS | Pruebas antes de implementación; generar y verificar tipos tras modificar SDL. |
| Compatibilidad operacional | PASS | Migración idempotente, errores de migración explícitos, Compose y tablas existentes preservados. |

## Project Structure

### Documentation (this feature)

```text
specs/003-cola-pedidos-barra/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── contrato-graphql.md
└── checklists/
    └── requirements.md
```

### Source Code (repository root)

```text
src/
├── app.ts
├── server.ts
├── inicializar.ts
├── services/
│   └── pedidos.service.ts
└── graphql/
    ├── schema.graphql
    ├── tipos-generados.ts
    ├── contexto.ts
    ├── loaders.ts
    └── resolvers/
        ├── consulta.ts
        ├── mutacion.ts
        └── pedido.ts

tests/
├── pedidos.test.ts
├── resolutores/
│   └── pedido.test.ts
└── integracion/
    ├── pedidos-publicos.test.ts
    ├── pedidos-admin.test.ts
    └── consultas-sql.test.ts

e2e/
└── panel-administracion.spec.ts
```

**Structure Decision**: Se extiende la aplicación web única y las carpetas
GraphQL/services existentes. El comportamiento de dominio y las transacciones
permanecen en `src/services/pedidos.service.ts`; los resolvers actuales se
amplían por tipo. Las pruebas unitarias, integración y E2E siguen las carpetas
y runners ya configurados.

## Complexity Tracking

No hay violaciones constitucionales que justificar. No se añaden tablas,
dependencias, servicios externos ni capas de persistencia nuevas.
