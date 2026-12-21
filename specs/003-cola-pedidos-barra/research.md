# Investigación: Cola de pedidos a la barra

**Feature**: [Cola de pedidos a la barra](spec.md)
**Fecha**: 2026-12-20

## Decisiones

### Reutilización del contrato GraphQL existente

- **Decisión**: Ampliar `Query.pedidos`, `Query.pedido` y `Mutation` en el SDL
  de producción; mantener el endpoint `POST /graphql`.
- **Evidencia**: `src/graphql/schema.graphql` ya contiene las consultas de
  pedidos y los tipos `Pedido`, `PedidoConItems` y `PedidoItem`. La mutación
  de estado aún no aparece en el SDL ni en `mutacionResolvers`.
- **Rationale**: Extender las operaciones existentes minimiza contratos
  duplicados y respeta que GraphQL sea el intermediario.
- **Alternativas consideradas**: Agregar rutas REST nuevas o un segundo
  endpoint; ambas opciones contradicen la arquitectura del proyecto.

### Reglas de estado en la capa de servicios

- **Decisión**: `pedidos.service.ts` valida y persiste las transiciones; los
  resolvers aplican autorización, validan la forma de entrada y traducen los
  errores de dominio a códigos GraphQL estables.
- **Evidencia**: El servicio actual crea con `abierto` y `cambiarEstado` acepta
  cualquier texto; la constitución exige que la lógica de negocio permanezca
  en `services/`.
- **Rationale**: Mantiene una única regla de transición para todos los
  llamadores y evita que una operación GraphQL eluda la validación.
- **Alternativas consideradas**: Implementar la máquina de estados dentro del
  resolver; se descarta porque duplica lógica y no protege otros llamadores
  del servicio.

### Consistencia ante cambios concurrentes

- **Decisión**: Leer el estado y actualizar el pedido dentro de una transacción
  que bloquee la fila hasta validar y persistir la transición.
- **Evidencia**: La especificación exige rechazar cambios que ya no sean
  válidos para el estado vigente; `src/db.ts` expone el pool PostgreSQL y no
  contiene actualmente una abstracción de transacciones.
- **Rationale**: Evita que dos solicitudes validen simultáneamente el mismo
  estado anterior y sobrescriban el resultado sin detectar el conflicto.
- **Alternativas consideradas**: Hacer `SELECT` y `UPDATE` separados sin
  bloqueo; no es suficiente para la condición de concurrencia. Añadir una
  columna de versión; se descarta porque la fila puede protegerse sin cambiar
  el esquema.

### Conversión de estados existentes

- **Decisión**: Aplicar una migración de datos idempotente y transaccional:
  `abierto` → `PENDIENTE`, `preparando` → `EN_PREPARACION`, `listo` → `LISTO`,
  `entregado` → `ENTREGADO`. Los pedidos nuevos se crean como `PENDIENTE`.
- **Evidencia**: `docker/initdb/01-esquema.sql` usa texto con default
  `abierto`; `pedidos.service.ts` persiste los mismos estados en minúscula.
  La aclaración de la especificación aprobó el mapeo de pedidos existentes.
- **Rationale**: Conserva pedidos activos e históricos y permite que toda la
  aplicación use los estados acordados, sin modificar columnas ni tablas.
  La migración debe poder repetirse sin alterar filas ya migradas.
- **Alternativas consideradas**: Mantener valores antiguos en consultas o
  convertirlos al vuelo; ambas producen estados persistidos mixtos y complican
  la validación de transiciones.
- **Datos inesperados**: No reasignar automáticamente valores que no estén en
  el mapa acordado. La migración debe informar los valores/filas incompatibles
  y fallar transaccionalmente para que se resuelvan sin pérdida de pedidos.

### Autorización y proyección pública

- **Decisión**: La consulta de lista y la mutación requieren identidad con rol
  `admin`, `barista` o `mozo`. El seguimiento por ID es público y expone estado,
  ítems y total, sin datos de cliente.
- **Evidencia**: Los roles están definidos en `src/tipos.ts`. El contrato de
  migración previo expone actualmente `pedidos` públicamente, pero la
  especificación de esta función y los requisitos acordados reservan la cola
  operativa al personal; el seguimiento público por ID se preserva como flujo
  separado.
- **Rationale**: Separa la operación del salón/barra del seguimiento del
  cliente y aplica mínimo acceso a datos personales.
- **Alternativas consideradas**: Dejar la lista completa pública; se descarta
  porque expone datos de todos los pedidos. Exigir sesión para el seguimiento
  por ID; contradice el flujo público aprobado.

### Carga de pedidos e ítems

- **Decisión**: Reutilizar DataLoaders por solicitud para cargar ítems y sus
  productos, y añadir una prueba de integración que mida consultas SQL al
  resolver 20 pedidos con ítems.
- **Evidencia**: `src/graphql/loaders.ts` ya agrupa items por `pedido_id` y
  productos por ID; el contexto crea instancias nuevas por solicitud.
- **Rationale**: Evita consultas individuales por ítem y conserva aislamiento
  de caché entre solicitudes.
- **Alternativas consideradas**: Añadir consultas SQL en cada resolver de
  campo; recrea el crecimiento N+1 que el proyecto exige evitar.

## Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Registros con estados históricos desconocidos | Migración transaccional con error explícito y sin mapeo por defecto. |
| Carrera entre dos cambios de estado | Bloqueo de fila y validación dentro de una misma transacción. |
| Lectura pública de datos privados del pedido | Tipo/proyección de seguimiento con solo los campos aprobados. |
| El cambio de SDL no se refleja en TypeScript | Ejecutar `npm run codegen` y `npm run typecheck` tras cambios del esquema. |
| Los tests comparten base o rate limiter | Ejecutar las suites de integración serialmente como establece `vitest.config.ts`. |
