# Registro TDD: Migración GraphQL

**Feature**: `002-migracion-graphql`
**Pull request**: pendiente; no se creó un PR en esta ejecución.

| Tarea | Prueba primero / rojo | Implementación | Verde |
|---|---|---|---|
| T001 | Línea base ejecutada antes de cambios | Sin cambios de aplicación | `docker compose exec -T app npm test`: 28/28; `npm run test:seguridad`: 29/29 |
| T002 | `node --test tests/documentacion/matriz-migracion.test.cjs` | La matriz ya contenía 57 casos originales y los cinco acordados | 1/1; sin correcciones necesarias |
| T003 | `tests/configuracion-migracion.test.cjs` falló por dependencias no fijadas | Versiones exactas instaladas y lockfile actualizado | Prueba de dependencias pasa |
| T004 | Prueba de configuración falló por scripts, config y suites `node:test` | Scripts Vitest, ejecución serial y migración de imports | Pruebas de configuración y `typecheck` pasan |
| T005 | Prueba de configuración falló por configuración y script Codegen ausentes | `codegen.ts`, normalizador y `npm run codegen` | Codegen genera ambos módulos; prueba reproducible y sin `any` pasa |
| T006 | Prueba de configuración falló por config/script E2E ausentes | `playwright.config.ts` y `npm run test:e2e` | Prueba de configuración pasa |
| T007 | `tests/integracion/graphql.test.ts`: HTTP 404 para `POST` y método no admitido | Montaje Apollo sobre Express y rechazo explícito de métodos distintos de POST | 2/2 |
| T008 | Prueba HTTP inicial; primera ejecución reveló inicio/montaje incorrecto | Inicio de Apollo antes de `listen` y middleware posterior a `start()` | Prueba HTTP y `typecheck` pasan |
| T009–T010 | `tests/helpers.test.ts` falló porque faltaba `solicitudGraphql` | Helper de Supertest con JSON, variables y token CSRF opcional | 2/2 |
| T011–T012 | `tests/resolutores/contexto.test.ts` falló porque faltaba el contexto | Contexto por solicitud y DataLoaders aislados | 1/1 y `typecheck` pasan |
| T013–T014 | `tests/codegen.test.ts` comprueba dos generaciones y ausencia de `any` | Generación desde SDL de producción y pruebas | Prueba reproducible pasa; ambos módulos se generan |
| T015–T016 | `tests/integracion/esquema-pruebas.test.ts` falló al faltar el SDL test-only | SDL de pruebas y carga condicionada por `NODE_ENV=test` | Prueba de aislamiento y `typecheck` pasan |
| T044 | Se añadieron casos para token CSRF distinto y mutaciones de preparación expuestas en el esquema de test | Se adaptó el helper de CSRF a la cookie y se verificó la carga de SDL usando `NODE_ENV=test` | Integración GraphQL 13/13 y seguridad 29/29 |
| T045 (parcial) | La prueba de página falló porque no emitía la cookie CSRF y seguía disponible `GET /api/csrf-token`; se añadió una aserción roja para evitar emitir cookies en rutas 404 | Middleware entrega la cookie legible `SameSite=Lax` solo en páginas HTML; sitio, panel y helpers usan esa cookie; se retiró la ruta auxiliar | Typecheck, integración GraphQL 13/13, seguridad 29/29 y E2E 3/3; queda pendiente la ejecución de `resetear`/`sembrar` |

El enlace al PR debe añadirse cuando se cree. Las pruebas que requieren la
base PostgreSQL se ejecutan en el servicio `app` de Compose; los procesos del
host no tienen configurada la variable `DB_USER`.
