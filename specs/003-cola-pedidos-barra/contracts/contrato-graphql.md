# Contrato GraphQL: Cola de pedidos a la barra

El contrato se añade a `POST /graphql` y extiende el SDL de producción
existente. Las firmas definitivas se mantienen en
`src/graphql/schema.graphql`.

## Estados

Los campos de estado devuelven texto con los valores canónicos
`PENDIENTE`, `EN_PREPARACION`, `LISTO`, `ENTREGADO` o `CANCELADO`.
Los argumentos `estado` se reciben como texto para que el resolver pueda
responder con `BAD_USER_INPUT` ante estados desconocidos o fuera del alcance
de la operación, en lugar de fallar antes de llegar al resolver por
validación de enum GraphQL.

## Consultas

| Campo | Acceso | Comportamiento |
|---|---|---|
| `pedidos(estado: String, mesa: String)` | Sesión con rol `admin`, `barista` o `mozo` | Devuelve solo `PENDIENTE`, `EN_PREPARACION` y `LISTO`, en orden ascendente de creación, con ítems, total y `creadoEn`. El filtro opcional `estado` acepta solo esos estados; `ENTREGADO`, `CANCELADO` o cualquier valor desconocido produce `BAD_USER_INPUT`. |
| `pedido(id)` | Público | Devuelve un `PedidoSeguimiento` con `id`, estado, total, `creadoEn` e ítems; no expone mesa ni cliente. Pedido inexistente produce `NOT_FOUND`. |

`PedidoSeguimiento` es una proyección independiente del tipo de pedido usado
para operaciones autenticadas y no contiene campos `mesa` ni `cliente`.

## Mutación

| Campo | Entrada | Acceso | Resultado |
|---|---|---|---|
| `cambiarEstadoPedido(id, estado: String!)` | ID y estado objetivo | Sesión con rol `admin`, `barista` o `mozo`; CSRF doble requerido | Pedido con estado persistido si la transición es válida. |

Transiciones aceptadas:

| Estado actual | Estado objetivo |
|---|---|
| `PENDIENTE` | `EN_PREPARACION` |
| `PENDIENTE` | `CANCELADO` |
| `EN_PREPARACION` | `LISTO` |
| `LISTO` | `ENTREGADO` |

## Errores

| `extensions.code` | Uso |
|---|---|
| `BAD_USER_INPUT` | Filtro de cola terminal/desconocido, estado objetivo desconocido, salto, retroceso, repetición o cancelación desde un estado distinto de `PENDIENTE`. |
| `NOT_FOUND` | ID de pedido inexistente. |
| `UNAUTHENTICATED` | Intento de consultar la cola o cambiar estado sin sesión. |
| `FORBIDDEN` | Sesión del rol `cliente` al consultar la cola o mutar estado. |
| `INTERNAL_SERVER_ERROR` | Error inesperado; mensaje genérico sin SQL ni stack trace. |

Las mutaciones solo se aceptan mediante `POST /graphql`, con las protecciones
CSRF y límites HTTP ya configurados en la aplicación.
