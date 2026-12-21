# Implementation Plan: Migración de la API y el frontend a GraphQL

**Branch**: `002-migracion-graphql` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-migracion-graphql/spec.md`

## Summary

Reemplazar las operaciones REST de negocio por un contrato GraphQL en
`POST /graphql` y migrar el sitio, el panel y las pruebas sin perder capacidades
ni cobertura. Se reutilizan servicios, persistencia, sesión y reglas de negocio;
el MVP US1 incluye el login público requerido para publicar reseñas; US2 migra
el uso de esa autenticación desde el panel, además de logout e identidad.
Se mantienen exclusivamente `GET /api/salud`, la ruta de carga de imágenes y
la publicación de `/uploads/`. La solución utiliza Apollo Server 4, GraphQL 16,
SDL como fuente de verdad, TypeScript estricto, tipos de resolvers generados,
Zod, Vitest/Supertest y Playwright, aplicando TDD a cada cambio.

## Technical Context

**Language/Version**: TypeScript 5.7.2; Node.js `>=20` en `package.json` y
Node.js 22 en Docker.

**Primary Dependencies**: Express 4.19.2 (existente); Apollo Server 4.13.0,
GraphQL 16.15.0, DataLoader 2.2.3 y Zod 4.1.12. Versiones directas fijadas
exactamente en `package.json`; lockfile actualizado y usado por Docker.

**Code Generation**: GraphQL Code Generator CLI 6.0.0,
`@graphql-codegen/typescript` 5.0.6 y
`@graphql-codegen/typescript-resolvers` 5.1.3. `npm run codegen` lee SDL de
producción y SDL de pruebas; genera tipos de producción y de test en archivos
separados y reproducibles.

**Storage**: PostgreSQL 16 y archivos bajo `uploads/`, sin cambios de esquema
ni traslado de reglas de negocio.

**Testing**: Vitest 3.2.4 y Vite 6.4.0 para pruebas unitarias, de resolvers y
de integración; Supertest 7.1.4 para HTTP; Playwright Test 1.58.2 para E2E.
Los archivos de pruebas funcionales y de seguridad existentes se conservan,
adaptando el transporte y los imports del runner. Los tests de integración
comparten PostgreSQL y se ejecutan sin paralelismo entre archivos para
preservar determinismo y aislamiento del rate limiter de login. Las pruebas
de integración verifican las cookies `sid` y `csrf` con `SameSite=Lax`,
`csrfPrevention` de Apollo, el token doble en todas las mutaciones excepto
`login`, el límite de cuerpo de 100 KB y el rechazo de batching. Las pruebas
unitarias de resolvers cubren Zod/`BAD_USER_INPUT` para cada mutación con
entradas; una prueba cuenta consultas SQL para detectar crecimiento N+1. Los
tests de login conservan sus códigos HTTP, mensajes genéricos, umbral de
fuerza bruta y exención al token CSRF doble.

**Target Platform**: Servidor Node.js/Express en Docker Compose sobre
PostgreSQL 16; desarrollo local en Windows y Linux.

**Project Type**: Aplicación web de un solo proyecto, con frontend estático y
servidor Express.

**Performance Goals**: La especificación no establece SLO de latencia,
concurrencia o disponibilidad. Se conserva el comportamiento actual y no se
introducen objetivos de rendimiento no acordados.

**Constraints**: `strict: true`; cero usos de `any` en código fuente,
resolvers y artefactos generados. Apollo Server 4 con su exportación `express4`
y `expressMiddleware`. SDL única fuente de verdad. Resolvers delgados y
delegación a `services/`. Profundidad máxima inicial 8, no más de 10 alias y
costo de consulta máximo 1000. Las listas GraphQL `productos`, `pedidos` y
`resenas` usan un límite predeterminado de 50 y máximo de 100; el seguimiento
básico del pedido es público, pero sus ítems/productos requieren rol de
personal. Apollo `csrfPrevention` está habilitado y complementa
el token CSRF doble requerido en todas las mutaciones GraphQL excepto
`login`, que conserva la excepción actual. Todas las entradas de mutación se
validan con Zod y sus fallos producen `BAD_USER_INPUT`. Las cookies `sid` y `csrf` usan
`SameSite=Lax`; el cuerpo JSON se limita a 100 KB y se deshabilitan las
solicitudes batch. La subida HTTP preservada también conserva el token doble.
`crearResena` requiere sesión y aplica texto de 3–500 caracteres y puntuación
entera de 1–5; el sitio público permite iniciar sesión con la mutación
existente. `crearPedido` requiere mesa y cliente; sus valores siguen las
restricciones definidas en `data-model.md`.
La base, `services/`,
`middleware/sesion.ts`, cookie de sesión, `docker-compose.yml`, salud y carga
de imágenes se conservan.

**Scale/Scope**: Catálogo inicial de 20 productos; usuarios, pedidos,
comentarios y reportes de una cafetería. Se migran las consultas y mutaciones
observables por los clientes y suites actuales; no se agregan funciones de
negocio.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate | Resultado | Evidencia / control |
|---|---|---|
| Conservar comportamiento y reglas de negocio | PASS | La migración solo cambia el transporte; resolvers delegan en `services/`. |
| GraphQL reemplaza REST salvo excepciones acordadas | PASS | Únicamente salud, carga de imágenes y publicación de uploads quedan fuera de GraphQL. |
| TDD y conservar cobertura funcional y de seguridad | PASS | Cada tarea de código/configuración/contrato tiene una prueba previa roja; las pruebas existentes se adaptan sin eliminar aserciones. |
| Seguridad y autorización equivalente | PASS | Contexto de sesión, CSRF, permisos, límites de consulta, Zod y errores seguros se prueban explícitamente; login conserva las aserciones actuales. |
| Nombres y artefactos del proyecto en español | PASS | Nuevos módulos de dominio, resolvers y pruebas siguen el español; nombres requeridos por herramientas se mantienen. |
| Apollo 4, GraphQL 16, TypeScript estricto y Codegen | PASS | Versiones exactas seleccionadas; generación reproducible y verificación automatizada de ausencia de `any`. |
| Persistencia, Docker Compose, salud y carga | PASS | No se cambia `docker-compose.yml`, esquema de base de datos ni contrato de las excepciones HTTP. |
| Pruebas de preparación no expuestas en producción | PASS | SDL de pruebas se añade al esquema solo con `NODE_ENV=test`; se prueban los dos entornos. |

No se identifican violaciones constitucionales. La prueba E2E usa Playwright
desde el host contra una instancia de aplicación de Compose con `NODE_ENV=test`;
el servicio y la red de producción de Compose no necesitan cambiar.

## Phase 0: Outline & Research

Decisiones consolidadas en [research.md](research.md):

- Apollo Server 4.13.0 es compatible con GraphQL 16.15.0 y expone
  `@apollo/server/express4`.
- Se fijan versiones compatibles con el `engines.node >=20` existente:
  Vitest 3.2.4, Vite 6.4.0 y Playwright Test 1.58.2.
- El resolver-codegen emite `any` en tipos auxiliares genéricos si se deja con
  su configuración predeterminada. Se configuran el contexto y los tipos de
  resolvers explícitamente y `npm run codegen` ejecuta una normalización
  determinista de esos comodines a `unknown`; una prueba verifica que los
  artefactos generados no contengan `any`.
- La suite de integración usa un único worker y base compartida; E2E arranca
  una instancia de Compose con schema de pruebas y base determinista.
- El SDL GraphQL previo contiene nombres y valores incompatibles con el
  dominio real y los tests. La implementación debe basarse en servicios y
  pruebas vigentes, no copiar ese SDL.

## Phase 1: Design & Contracts

- [Modelo de datos](data-model.md): representa las filas y agregados existentes;
  no propone migraciones SQL.
- [Contrato GraphQL](contracts/contrato-graphql.md): enumera operaciones,
  argumentos, acceso y excepciones HTTP.
- [Guía de validación](quickstart.md): pasos reproducibles para codegen,
  typecheck, suites Vitest, E2E y Docker Compose.
- La especificación es la fuente de los flujos y criterios de aceptación; este
  plan aplica las decisiones técnicas normativas de la constitución vigente.

### Post-Design Constitution Check

| Gate | Resultado | Validación de diseño |
|---|---|---|
| Reglas de negocio fuera de resolvers | PASS | El mapa de operaciones enlaza cada resolver con el servicio existente. |
| SDL como única fuente de verdad | PASS | SDL de producción y extensión de tests son las entradas de Codegen; no se mantienen tipos manuales duplicados. |
| Tipado estricto sin `any` | PASS | La generación normaliza comodines del plugin y codegen/typecheck verifican el artefacto final. |
| Seguridad, sesión y CSRF | PASS | Contrato incluye identidad contextual, Apollo CSRF prevention, token doble para mutaciones excepto `login`, cookies `SameSite=Lax`, Zod, límites y errores normalizados. |
| Tests y TDD | PASS | Tests existentes adaptados, ejecución serial sobre DB compartida y pruebas E2E aisladas. |
| Excepciones HTTP y Compose | PASS | Se preservan salud, carga y uploads; `docker-compose.yml` queda fuera del cambio. |

## Project Structure

### Documentation (this feature)

```text
specs/002-migracion-graphql/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── contrato-graphql.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── app.ts                         # Express, rutas preservadas y middleware GraphQL
├── server.ts                      # Inicialización y ciclo de vida Apollo
├── services/                      # Se conserva la lógica y sus contratos
├── middleware/
│   └── sesion.ts                  # Se conserva la sesión existente
├── routes/
│   └── subida-imagenes.routes.ts  # Única ruta REST de negocio conservada
├── graphql/
│   ├── schema.graphql             # SDL de producción
│   ├── esquema-pruebas.graphql    # Extensión cargada solo en tests
│   ├── tipos-generados.ts         # Tipos de producción, generados desde SDL
│   └── tipos-pruebas-generados.ts # Tipos test-only, generados desde SDL de tests
│   ├── contexto.ts
│   ├── loaders.ts
│   ├── seguridad.ts
│   └── resolvers/
│       ├── consulta.ts
│       ├── mutacion.ts
│       ├── producto.ts
│       ├── pedido.ts
│       ├── resena.ts
│       ├── usuario.ts
│       └── reporte.ts
└── public/
    └── js/
        ├── app.js                 # Cliente GraphQL del sitio
        └── admin.js               # Cliente GraphQL del panel

tests/
├── helpers.ts                     # Fixtures/resets GraphQL y agente Supertest
├── productos.test.ts              # Casos existentes migrados a Vitest/GraphQL
├── pedidos.test.ts
├── auth.test.ts
├── reportes.test.ts
├── seguridad.test.ts
├── seguridad-login.test.ts
├── seguridad-fuerza-bruta.test.ts
├── resolutores/                   # Unit tests por dominio de resolver
└── integracion/                   # Contrato HTTP GraphQL con Supertest
e2e/
├── sitio-publico.spec.ts
└── panel-administracion.spec.ts

codegen.ts
vitest.config.ts
playwright.config.ts
scripts/
└── normalizar-tipos-codegen.ts
```

**Structure Decision**: Se conserva la aplicación monolítica Express y los
servicios existentes. El servidor añade GraphQL en `src/graphql/`, extrae la
carga de imágenes a una ruta HTTP separada y mantiene los archivos de pruebas
funcionales y de seguridad en sus rutas actuales. Las nuevas pruebas por
responsabilidad van en carpetas españolas; Playwright usa su configuración
convencional y ejecuta E2E por separado.

## Complexity Tracking

No hay violaciones constitucionales que justificar. El normalizador de tipos
es una adaptación acotada al requisito de no usar `any`: se genera desde SDL y
se valida para evitar deriva manual.
