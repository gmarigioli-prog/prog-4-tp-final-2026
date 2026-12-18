# Investigación: Migración GraphQL

**Feature**: [Migración de la API y el frontend a GraphQL](spec.md)
**Fecha**: 2026-12-18

## Decisiones

### Servidor GraphQL y compatibilidad

- **Decisión**: Apollo Server 4.13.0 con GraphQL 16.15.0, Express 4.19.2 y
  `expressMiddleware` importado desde `@apollo/server/express4`.
- **Rationale**: El paquete Apollo 4.13.0 exporta explícitamente el subpath
  `./express4`, y declara `graphql ^16.6.0` como peer dependency, compatible con
  16.15.0. Esto cumple el requisito de integrar Apollo sobre el Express actual
  sin añadir un adaptador de otra familia de versiones.
- **Alternativas consideradas**: Apollo Server 5, que queda fuera del requisito
  de versión; reemplazar Express, que contradice la arquitectura conservada.

### Versiones de herramientas de pruebas

- **Decisión**: Fijar Vitest 3.2.4 y Vite 6.4.0, Supertest 7.1.4 y
  `@playwright/test` 1.58.2 como dependencias directas exactas.
- **Rationale**: El proyecto declara Node `>=20` y el contenedor parte de
  Node 22. Vitest 3.2.4 acepta Node 20 y Vite >=5; Vite 6.4.0 acepta Node 20 y
  22; Playwright Test 1.58.2 acepta Node >=18. La documentación actual de
  Vitest 5 exige Node >=22.12, que no está garantizado por el mínimo actual,
  así que no se adopta esa versión.
- **Alternativas consideradas**: Adoptar Vitest 5 y elevar el mínimo del
  proyecto; se descarta porque requeriría ampliar el alcance y quitar soporte
  Node 20 sin petición expresa.

### Migración de la suite

- **Decisión**: Migrar los imports de `node:test` a Vitest sin retirar ni
  renombrar los casos existentes; usar Supertest en las suites HTTP y ejecutar
  integración de a un archivo por vez. Mantener `seguridad-login.test.ts`
  aislado del resto.
- **Rationale**: Los casos existentes comparten una base PostgreSQL, limpian
  datos creados por la batería de seguridad y dependen de un limitador de
  intentos de login por proceso. El paralelismo puede causar datos cruzados o
  falsos bloqueos; serializar preserva el comportamiento actual de
  `--test-concurrency=1`.
- **Alternativas consideradas**: Paralelismo global o una base compartida para
  workers; se descartan porque no ofrecen aislamiento con la infraestructura
  existente.

### E2E y Compose

- **Decisión**: Playwright corre en el host, con PostgreSQL y la aplicación
  iniciados desde Docker Compose. La ejecución E2E lanza el servicio `app` con
  `NODE_ENV=test`, `--service-ports` y un `APP_PORT` configurable; Playwright
  espera `GET /api/salud` antes de abrir el navegador.
- **Rationale**: Los navegadores de Playwright se instalan en el host y no
  requieren añadirlos a la imagen de producción. `docker-compose.yml` conserva
  sus servicios y red; el entorno test carga exclusivamente el SDL y las
  mutaciones de preparación E2E.
- **Alternativas consideradas**: Instalar Chromium en la imagen runtime o
  editar Compose para activar mutaciones de prueba; se descartan por tamaño,
  exposición y alcance.

### SDL y tipos estrictos generados

- **Decisión**: `schema.graphql` es el esquema de producción; un SDL adicional
  de pruebas extiende la mutación solo en `NODE_ENV=test`. Codegen genera
  firmas de producción desde el SDL de producción y firmas test-only desde el
  SDL combinado, guardándolas por separado. La configuración fija `Contexto`,
  evita firmas abiertas y ejecuta una transformación determinista de comodines
  genéricos `any` a `unknown`; `npm run codegen` ejecuta generación y
  normalización.
- **Rationale**: La documentación de `typescript-resolvers` muestra tipos
  auxiliares con `any` por defecto, incluso para firmas genéricas. El contexto
  explícito resuelve el tipo del request; la normalización de los comodines
  auxiliares preserva el uso normal de resolvers y satisface la prohibición
  constitucional de `any`. La prueba de codegen detecta cualquier cambio
  incompatible en la forma generada.
- **Alternativas consideradas**: Aceptar `any` generado (incumple la
  constitución), editar a mano el output (se pierde al regenerar), o mantener
  tipos de resolvers manuales separados (duplica la fuente de verdad).

### Seguridad de GraphQL y CSRF

- **Decisión**: Validar el token CSRF en las mutaciones de GraphQL y la ruta
  conservada de carga de imágenes. Emitir el token legible por el frontend al
  servir el documento estático y renovarlo tras crear sesión; exigir token en
  cabecera que coincida con la cookie y validar el origen. Retirar
  `GET /api/csrf-token`. Aplicar profundidad máxima 8, hasta 10 alias y costo
  de consulta máximo 1000; no truncar las colecciones devueltas por servicios.
- **Rationale**: La migración elimina las rutas REST auxiliares pero debe
  mantener CSRF y la cookie de sesión. El frontend debe adquirir el token por
  el propio flujo estático, sin crear una excepción REST adicional.
  Los límites reducen abuso de alias, anidamiento y consultas costosas; el
  presupuesto no cambia el contenido de listas ya existente.
- **Alternativas consideradas**: Mantener el endpoint REST de token (viola la
  excepción de rutas acordada), confiar solo en SameSite (no reemplaza el
  control CSRF explícito), limitar resultados de listas (cambia el
  comportamiento).

### Contrato del dominio

- **Decisión**: Traducir las operaciones a GraphQL a partir de los servicios,
  tipos compartidos, SQL y pruebas actuales; no reutilizar literalmente el
  SDL GraphQL borrador que existe en el repositorio.
- **Rationale**: El SDL encontrado usa roles, estados, nombres de campos y
  entidades incompatibles con las tablas y tests activos, por ejemplo `Mesa`,
  enum `PENDIENTE` y estado de pedido actual `abierto`. La fuente de
  comportamiento son los servicios y pruebas que la migración debe preservar.
- **Alternativas consideradas**: Adoptar ese SDL como contrato final; se
  descarta porque cambiaría las funciones existentes y rompería los tests.

## Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Defaults genéricos de Codegen reintroducen `any` | Test de regeneración que busca `any`, pin de Codegen y normalizador determinista. |
| El rate limiter de login afecta otros tests | Archivo aislado y ejecución Vitest serial, conservando el setup previo. |
| Las mutaciones de test se filtran a producción | SDL y resolvers test-only se cargan solo bajo `NODE_ENV=test`; test negativo en modo producción. |
| La API puede perder una operación REST existente | Inventario de rutas en el contrato y test de paridad funcional antes de retirar REST. |
| CSRF deja de funcionar al retirar su endpoint de token | Cookie emitida desde páginas estáticas, rotación con login y pruebas de mutación sin token/con token. |
| El montaje de GraphQL rompe el inicio del servidor | Inicialización Apollo antes de `listen`; prueba de arranque y healthcheck existente. |
| Playwright usa un puerto ya ocupado | `APP_PORT` configurable y guía E2E con puerto dedicado. |

## Fuentes

- Apollo Server 4.13.0: metadatos de peer dependencies, engines y exports de
  [`@apollo/server`](https://registry.npmjs.org/@apollo/server/4.13.0).
- GraphQL Code Generator:
  [TypeScript Resolvers](https://the-guild.dev/graphql/codegen/plugins/typescript/typescript-resolvers)
  y [configuración](https://the-guild.dev/graphql/codegen/docs/config-reference/codegen-config).
- Vitest 3:
  [guía de inicio](https://v3.vitest.dev/guide/) y
  [migración](https://v3.vitest.dev/guide/migration.html).
- Playwright:
  [guía de instalación y ejecución E2E](https://playwright.dev/docs/intro).
- Compatibilidad de paquetes confirmada con los metadatos del registry npm
  consultados para las versiones exactas que se fijan en este plan.
