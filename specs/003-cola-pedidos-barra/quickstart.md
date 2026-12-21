# Guía de validación: Cola de pedidos a la barra

La guía valida las operaciones GraphQL, las transiciones de estado, la
autorización y la migración de pedidos existentes usando los servicios Docker
Compose existentes.

## Prerrequisitos

- Docker Compose v2 en ejecución.
- Dependencias instaladas en la imagen de aplicación.
- Variables PostgreSQL configuradas por el Compose del proyecto.

## Preparar el entorno

```powershell
docker compose up -d --build
docker compose exec -T -e NODE_ENV=test app npm run codegen
docker compose exec -T -e NODE_ENV=test app npm run typecheck
```

Esperado: el servidor arranca con la migración de estados completada; Codegen y
TypeScript terminan sin errores.

## Pruebas de transición y autorización

```powershell
docker compose exec -T -e NODE_ENV=test app npm test -- tests/resolutores/pedido.test.ts
docker compose exec -T -e NODE_ENV=test app npm test -- tests/integracion/pedidos-admin.test.ts
```

Esperado:

- Personal `admin`, `barista` y `mozo` puede avanzar
  `PENDIENTE` → `EN_PREPARACION` → `LISTO` → `ENTREGADO`.
- Personal autorizado puede cancelar solo desde `PENDIENTE`.
- Saltos, retrocesos, estados desconocidos y cancelación tardía producen
  `BAD_USER_INPUT` y no cambian el pedido.
- La falta de sesión produce `UNAUTHENTICATED`; el rol `cliente` produce
  `FORBIDDEN`.
- Un ID inexistente produce `NOT_FOUND`.
- Dos cambios concurrentes no confirman una transición que ya no es válida.
- La mutación por GET y las solicitudes sin token CSRF doble son rechazadas.
- Filtrar la cola por `ENTREGADO`, `CANCELADO` o un estado desconocido produce
  `BAD_USER_INPUT`.

## Seguimiento y volumen de cola

```powershell
docker compose exec -T -e NODE_ENV=test app npm test -- tests/integracion/pedidos-publicos.test.ts
docker compose exec -T -e NODE_ENV=test app npm test -- tests/integracion/pedidos-admin.test.ts
docker compose exec -T -e NODE_ENV=test app npm test -- tests/integracion/consultas-sql.test.ts
docker compose exec -T -e NODE_ENV=test app npm run test:e2e -- e2e/panel-administracion.spec.ts
```

Esperado:

- El seguimiento público por ID devuelve estado, ítems, total y `creadoEn`,
  sin campos de cliente o mesa; un ID inexistente produce `NOT_FOUND`.
- La lista de cola requiere un rol de personal y excluye pedidos terminales
  incluso cuando se especifica un filtro de estado; un filtro terminal o
  desconocido produce `BAD_USER_INPUT`.
- La prueba de 20 pedidos confirma que el número de consultas SQL no crece
  una consulta individual por cada ítem/producto.
- El E2E confirma que el panel consulta y cambia estados por GraphQL, envía el
  token CSRF en la mutación y no solicita `/api/pedidos`.

## Verificación de migración y suites

Probar con filas que contengan los estados anteriores `abierto`,
`preparando`, `listo` y `entregado`; volver a ejecutar la migración para
confirmar idempotencia. Probar también un valor desconocido y confirmar que la
migración informa el problema y revierte sin reescribir filas.

Después ejecutar:

```powershell
docker compose exec -T -e NODE_ENV=test app npm test -- tests/pedidos.test.ts tests/integracion/pedidos-publicos.test.ts tests/integracion/pedidos-admin.test.ts tests/integracion/consultas-sql.test.ts tests/resolutores/pedido.test.ts
docker compose exec -T -e NODE_ENV=test app npm run test:seguridad
docker compose exec -T -e NODE_ENV=test app npm test -- tests/integracion/seguridad-graphql.test.ts
```

Los tests contra la base compartida y el rate limiter deben ejecutarse en
serie. Para firmas y campos exactos de las operaciones, consultar
[contrato-graphql.md](contracts/contrato-graphql.md); para reglas de estado y
datos persistidos, consultar [data-model.md](data-model.md).
