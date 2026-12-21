# Contrato GraphQL de la aplicación

El endpoint único de API de negocio es `POST /graphql`. Las operaciones y los
campos GraphQL usan nombres en español y devuelven proyecciones tipadas,
errores GraphQL y los datos de negocio actuales. La tabla enumera el mínimo de
operaciones que debe existir; SDL es la definición formal.

## Consultas de producción

| Campo | Entrada | Acceso | Comportamiento |
|---|---|---|---|
| `productos(filtro, limite)` | tipo, variedad, texto, límite opcional (1–100; predeterminado 50) | Público | Lista catálogo activo con filtros opcionales, precio de dominio calculado y máximo de resultados acotado. |
| `producto(id)` | ID | Público | Devuelve producto o `null` si no existe. |
| `variedades` | — | Público | Devuelve variedades disponibles del catálogo. |
| `pedidos(estado, mesa, limite)` | estado, mesa, límite opcional (1–100; predeterminado 50) | Personal | Lista pedidos activos en orden de creación, con máximo de resultados acotado. |
| `pedido(id)` | ID | Público | Devuelve campos básicos de seguimiento; `items` requiere rol de personal. |
| `resenas(limite)` | límite opcional (1–100; predeterminado 50) | Público | Lista reseñas nuevas primero, con máximo de resultados acotado. |
| `reporteFacturacion` | — | Público, como la ruta actual | Importe y cantidad de pedidos. |
| `reporteCantidadVendida` | — | Público, como la ruta actual | Unidades agrupadas por tipo. |
| `reporteMasVendido` | — | Público, como la ruta actual | Producto con más unidades o `null`. |
| `reporteTicketPromedio` | — | Público, como la ruta actual | Promedio por pedido. |
| `reporteVentasPorVariedad(variedad)` | variedad | Público, como la ruta actual | Ventas agrupadas por producto para variedad válida. |
| `usuarios` | — | `admin` | Usuarios sin contraseñas ni secretos. |
| `yo` | — | Sesión requerida | Identidad de la cookie de sesión actual; sin sesión produce `UNAUTHENTICATED`, conservando el rechazo actual (HTTP 401). |
| `diagnostico` | — | `admin`, como la ruta actual | Datos de diagnóstico no sensibles, sin secretos ni stack traces. |

### Resumen del panel

El panel conserva cuatro tarjetas: facturación total, pedidos registrados,
producto más vendido y unidades vendidas por tipo. El cliente solicita esos
datos en una sola operación GraphQL mediante los campos raíz existentes:
`reporteFacturacion`, `reporteMasVendido` y `reporteCantidadVendida`.
`reporteFacturacion` aporta las dos primeras tarjetas (`facturado` y `pedidos`).
No se añade un resolver o una regla de negocio de resumen independiente.

## Mutaciones de producción

| Campo | Entrada | Acceso | Resultado |
|---|---|---|---|
| `login` | username, password | Público; Apollo CSRF prevention; excepción al token doble como en el flujo actual | Usuario público y cookie `sid`; login válido HTTP 200, credenciales inválidas HTTP 401 y mensaje genérico. |
| `logout` | — | Público; Apollo CSRF prevention y token doble | Invalida la sesión si existe y limpia cookie; devuelve confirmación. |
| `crearPedido` | `mesa` obligatoria (texto con valor de 1 a 20), `cliente` obligatorio (1–50 caracteres con letras, espacios, apóstrofe o guion), `items` (productoId y cantidad) | Público; Apollo CSRF prevention y token doble | Pedido con total calculado por servicio. Mesa o cliente omitidos, `null` o inválidos producen `BAD_USER_INPUT`; sus ítems requieren rol de personal. |
| `cambiarEstadoPedido` | id, estado | Público; Apollo CSRF prevention y token doble | Pedido actualizado o error de no encontrado/validación. |
| `crearResena` | autor (2–40), texto (3–500), calificación entera (1–5) | Sesión requerida; Apollo CSRF prevention y token doble | Reseña creada. Sin sesión, `UNAUTHENTICATED`; entradas inválidas producen `BAD_USER_INPUT`. |
| `eliminarResena` | id | `admin` exclusivamente; Apollo CSRF prevention y token doble | Reseña eliminada; sin sesión/rol, `FORBIDDEN`. |
| `crearProducto` | campos del producto | `admin`; Apollo CSRF prevention y token doble | Producto creado; duplicado produce error de conflicto controlado. |
| `actualizarProducto` | id y cambios | `admin`; Apollo CSRF prevention y token doble | Producto actualizado o `null`/error no encontrado coherente con la UI. |
| `eliminarProducto` | id | `admin`; Apollo CSRF prevention y token doble | Baja lógica (`activo=false`) o resultado no encontrado. |
| `actualizarUsuario` | id y campos permitidos | `admin`; Apollo CSRF prevention y token doble | Usuario actualizado; sin contraseña en respuesta. |
| `cambiarContrasena` | contraseña nueva | `admin`; Apollo CSRF prevention y token doble | Contraseña actualizada; respuesta nunca incluye su valor/hash. |
| `probarConexion` | host | `admin`; Apollo CSRF prevention y token doble | Host se valida contra allowlist existente y retorna salida segura. |

## Operaciones reservadas para pruebas

SDL de test extiende el tipo `Mutation` únicamente bajo `NODE_ENV=test`:

| Campo | Entrada | Resultado |
|---|---|---|
| `resetear` | — | Deja la base en estado inicial determinista. |
| `sembrar` | — | Carga fixtures deterministas para test/E2E. |

Estas operaciones deben fallar como campos desconocidos en esquema de
producción. No se mantienen resolvers ni campos de prueba en el SDL de
producción. En el transporte HTTP de test, ambas mutaciones exigen el token
CSRF doble.

## Contrato de transporte y seguridad

- GraphQL acepta solicitudes HTTP `POST` con `Content-Type: application/json`
  y cuerpo `{ "query": "...", "variables": { ... } }`.
- Apollo Server se configura con `csrfPrevention` habilitado. Las solicitudes
  de navegador deben usar `Content-Type: application/json` o una cabecera
  propia que fuerce preflight. Además, toda mutación de producción y las
  mutaciones de test `resetear`/`sembrar`, excepto `login`, requieren
  que el token aleatorio de la cookie legible `csrf` coincida con
  `X-CSRF-Token` y, si existe sesión, con el token CSRF almacenado en ella;
  `login` conserva la excepción actual al token doble. Las mutaciones
  protegidas conservan la validación de origen vigente.
- El cuerpo JSON de GraphQL tiene un máximo de 100 KB y no se admiten solicitudes
  batch.
- Se conserva la validación de origen vigente según la operación y el
  middleware REST que la originaba; `login` mantiene su excepción actual.
- Se conservan las expectativas de los tests actuales de seguridad de
  autenticación: los errores por credenciales inválidas mantienen HTTP 401 y
  el mismo mensaje genérico para usuario inexistente y contraseña incorrecta;
  la fuerza bruta conserva el umbral y los estados de bloqueo admitidos
  (429/403/423). El envoltorio GraphQL no debe debilitar estas aserciones.
- La autorización por sesión sigue aplicándose a las operaciones que la
  requieren. La cookie `sid` conserva `HttpOnly`, `SameSite=Lax` y `Secure`
  en producción; la cookie `csrf` usa `SameSite=Lax`. El token se entrega al
  servir el sitio y se rota al iniciar sesión.
- La política de autorización de cada operación mantiene sus controles
  existentes. `Query.pedidos` requiere rol de personal; `Query.pedido(id)`
  mantiene públicos `id`, `estado`, `total` y `creadoEn`, pero el campo
  `items` de `Pedido`, `PedidoConItems` y `PedidoSeguimiento`, así como
  `PedidoItem.producto`, requiere autorización propia de personal. `eliminarResena`
  requiere `admin`.
- La ruta preservada `POST /api/admin/subir-archivo` conserva su protección
  CSRF doble existente. Su cookie legible se entrega al servir el sitio y se
  rota al iniciar sesión; no se conserva `GET /api/csrf-token`.
- `GET /api/salud` sigue respondiendo con su contrato actual.
- `POST /api/admin/subir-archivo` y la publicación estática `/uploads/` se
  mantienen con validación, autorización, límites y errores actuales.
- El resto de rutas REST de negocio devuelve no encontrado después de la
  migración; no hay fallback REST.
- Validación Zod se traduce a `errors[].extensions.code = BAD_USER_INPUT`;
  fallos de autenticación/autorización usan códigos seguros; excepciones
  internas no exponen SQL, stack traces, secretos ni credenciales.
- Se rechazan consultas que superen profundidad 8, más de 10 alias o costo
  computado 1000. Las listas GraphQL `productos`, `pedidos` y `resenas` usan
  `limite` (predeterminado 50, máximo 100); valores fuera de 1–100 producen
  `BAD_USER_INPUT` y las consultas SQL aplican el límite parametrizado.

## Mapa de compatibilidad

El inventario completo de rutas, consumidores y suites afectadas está en
[spec.md, Inventario de rutas REST, consumidores y pruebas](../spec.md#inventario-de-rutas-rest-consumidores-y-pruebas).
La correspondencia caso por caso de los tests existentes está en
[matriz-pruebas-migracion.md](../matriz-pruebas-migracion.md). Las rutas REST de
negocio se retiran después de migrar sus consumidores; salud, subida de imagen
y serving de archivos son las excepciones HTTP preservadas.
