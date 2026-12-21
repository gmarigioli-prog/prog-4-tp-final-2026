# Modelo de datos: Cola de pedidos a la barra

**Fuente de verdad persistente**: las tablas PostgreSQL existentes `pedidos` y
`pedido_items`; no se agregan tablas ni columnas.

## Pedido

- **Identidad**: `id` entero autogenerado.
- **Campos conservados**: `mesa`, `cliente`, `total`, `creado_en` y sus
  relaciones existentes con los ítems.
- **Estado persistido**: uno de `PENDIENTE`, `EN_PREPARACION`, `LISTO`,
  `ENTREGADO` o `CANCELADO`.
- **Creación**: todo pedido nuevo empieza en `PENDIENTE`; productos, cantidades
  y total siguen las reglas actuales del servicio.
- **Relación**: un pedido contiene uno o más `PedidoItem`; cada ítem identifica
  un producto y su cantidad/precio capturado.
- **Orden de cola**: los pedidos activos se muestran del más antiguo al más
  reciente.

## Migración de estados

| Estado persistido actual | Estado canónico |
|---|---|
| `abierto` | `PENDIENTE` |
| `preparando` | `EN_PREPARACION` |
| `listo` | `LISTO` |
| `entregado` | `ENTREGADO` |

La conversión debe ser transaccional, idempotente y ejecutarse antes de aceptar
operaciones que dependan del ciclo nuevo. Los valores desconocidos no se
convierten ni eliminan silenciosamente: la migración debe fallar con un error
operable y revertir sus cambios.

## Estado y transiciones

```text
PENDIENTE ──> EN_PREPARACION ──> LISTO ──> ENTREGADO
     └──────> CANCELADO
```

- `ENTREGADO` y `CANCELADO` son terminales.
- No se permiten saltos, retrocesos, repetir estado ni cancelar después de
  `PENDIENTE`.
- La validación y persistencia de una transición son atómicas.
- Una transición inválida no modifica el pedido y se informa como
  `BAD_USER_INPUT`.
- Si no existe el pedido, se informa como `NOT_FOUND`.

## Autorización y proyecciones

- `admin`, `barista` y `mozo` pueden consultar la cola y cambiar estados.
- `cliente` y personas sin sesión no pueden consultar la lista operativa ni
  modificar estados.
- El seguimiento de un pedido conocido por ID es público y contiene solamente
  `id`, `estado`, `total`, `creado_en` e ítems con su producto.
- La respuesta pública no contiene `cliente`, `mesa`, datos de sesión ni
  credenciales.
- Los loaders de pedido y producto son por solicitud y no comparten caché
  entre identidades.
