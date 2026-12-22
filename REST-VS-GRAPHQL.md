# REST vs. GraphQL: qué ganó y qué perdió el grupo

Esta comparación describe la migración de Cafetería Origen, no una regla
universal sobre cuál tecnología es mejor. GraphQL es el contrato principal de
las operaciones que ya migraron; la carga de archivos y varias partes del
panel todavía usan REST.

## Balance de la migración

| Tema | REST | GraphQL en este proyecto | Balance |
|---|---|---|---|
| Forma de pedir datos | Cada ruta define los campos que devuelve. | El cliente elige campos y relaciones en la operación. | Ganamos flexibilidad: la cola puede solicitar pedido, ítems y nombre del producto en una operación. |
| Cantidad de rutas | Una ruta por recurso y acción, por ejemplo `GET /api/pedidos` y `PATCH /api/pedidos/:id/estado`. | Las operaciones migradas comparten `POST /graphql` y un SDL tipado. | Menos URLs que coordinar para esas operaciones; hay que mantener el esquema, resolvers y permisos por campo. |
| Caché HTTP | `GET` puede aprovechar cachés de navegador/proxy y validadores como `ETag` y `Cache-Control`. La aplicación debe definir una política de frescura adecuada. | El endpoint GraphQL de este proyecto acepta `POST`; `GET /graphql` devuelve `405`. La caché HTTP compartida no puede reutilizarse directamente por URL como en un `GET` de recurso. | Perdimos la ruta sencilla de caché HTTP para consultas GraphQL. No se configuraron queries persistidas, GET GraphQL ni caché normalizada como sustituto. |
| Códigos de estado | El estado suele describir el resultado: por ejemplo, `201` al crear, `404` si falta el pedido, `401` sin sesión o `403` sin permisos. | Una operación GraphQL ejecutada puede responder `200` y llevar errores de resolver en `errors[]`, identificados por `extensions.code`. | El cliente obtiene códigos GraphQL estables, pero debe revisar el cuerpo además del estado HTTP. No todos los errores son `200`: CSRF puede responder `403`, límites de transporte `413` y algunas fallas de autenticación `401`. |
| Errores y datos parciales | La respuesta pertenece a una ruta; un error normalmente invalida esa solicitud. | Una respuesta puede incluir `data` y `errors` a la vez. | Ganamos errores por campo y códigos de dominio; aumenta la responsabilidad del cliente de comprobar errores parciales. |
| Autorización | Se suele aplicar middleware por ruta. | Puede aplicarse en operaciones y campos relacionados, además de la raíz. | Ganamos control fino, pero hay que proteger cada relación sensible; no alcanza con validar la consulta raíz. |
| Subida de archivos | HTTP maneja bien `multipart/form-data` y respuestas de archivos. | El SDL de esta aplicación no define una mutación para subir archivos. | La carga se mantuvo como REST: `POST /api/admin/subir-archivo`; los archivos se sirven desde `/uploads/`. Se evitó introducir un transporte binario GraphQL, aunque el cliente actual convierte el archivo a Base64 y lo envía en JSON. |
| Operación y límites | Límites por ruta y método. | Una única puerta de entrada puede recibir consultas con costos muy distintos. | GraphQL exige límites explícitos de tamaño, alias, profundidad, costo, batching y listas; no se deben inferir por usar un schema. |

## Peticiones de la pantalla de pedidos: medición

Se contó la petición de red que carga la cola para la tabla de pedidos, sin
contar HTML, JavaScript, CSS, login, refrescos ni cambios de estado. Se usó el
mismo navegador Chromium, la misma aplicación local y la misma sesión de
personal. La captura fue de eventos `Network` del Chromium DevTools Protocol,
el **21 de diciembre de 2026**. Había cero pedidos en la base durante la
medición; esto afecta el tamaño de respuesta, no el conteo de solicitudes.

| Versión de la carga de pedidos | Petición observada | Cantidad | Estado HTTP |
|---|---|---:|---:|
| REST anterior | `GET /api/pedidos` | **1** | `200` |
| GraphQL actual | `POST /graphql` con `Query.pedidos` | **1** | `200` |

El punto de partida REST se verificó contra la implementación histórica del
cliente (`cargarPedidos()` llamaba a `GET /api/pedidos`) y se reprodujo esa
petición en el navegador; GraphQL se contó con el query equivalente del cliente
actual. Por tanto, para **la carga aislada de la tabla**, el resultado medido
es **1 → 1 petición**, no una reducción. La operación GraphQL pide además los
ítems y el nombre del producto en la misma respuesta; el GET REST histórico
devolvía la fila del pedido sin esos campos relacionados, por lo que las
respuestas no contienen exactamente los mismos datos.

La pantalla completa del panel tampoco debe confundirse con ese conteo: en la
captura posterior al login se observaron **11 peticiones API** (3 a GraphQL y
8 a rutas REST). El panel sigue híbrido: por ejemplo, productos, reportes y
usuarios aún realizan llamadas REST. La cifra de la tabla compara solo la
carga de pedidos.

### Cómo repetir la medición en DevTools

1. Abre `http://localhost:8080/admin.html`, inicia sesión con un usuario de
   personal y abre DevTools (`F12`).
2. En **Network**, activa **Preserve log** y filtra por `pedidos` o `graphql`.
3. Para la línea REST, reproduce `GET /api/pedidos` (la ruta que usaba el
   cliente anterior). Cuenta una fila de red.
4. Para la línea GraphQL, actualiza el panel o ejecuta la operación de carga de
   pedidos. Cuenta la solicitud `POST /graphql`; `Request Payload` muestra la
   operación y `Response` sus campos seleccionados.
5. Si comparas tiempos o bytes además del número de solicitudes, usa una base
   con datos equivalentes, conserva las mismas condiciones de caché y anota
   esos resultados por separado. Un solo conteo no demuestra una mejora de
   latencia.

## Qué falta migrar

La migración visible en el cliente no ha reemplazado todas las llamadas REST:
la pantalla de pedidos consulta GraphQL, mientras otras partes del panel
todavía llaman rutas como `/api/productos`, `/api/reportes/*` y
`/api/admin/usuarios`. La subida de archivos permanece REST de forma
intencional. En consecuencia, el beneficio de un endpoint de negocio único
aplica únicamente a las operaciones GraphQL ya implementadas, no a toda la
aplicación.

## Referencias del proyecto

- [README](README.md): instalación, pruebas, SDL de producción y ejemplos de
  operaciones.
- [SDL de producción](src/graphql/schema.graphql): definición de consultas,
  mutaciones y tipos disponibles.
- [Cliente del panel](src/public/js/admin.js): operaciones GraphQL y llamadas
  REST que usa actualmente la interfaz.
