# Contrato GraphQL de la aplicación

El endpoint único de API de negocio es `POST /graphql`. Las operaciones y los
campos GraphQL usan nombres en español y devuelven proyecciones tipadas,
errores GraphQL y los datos de negocio actuales. La tabla enumera el mínimo de
operaciones que debe existir; SDL es la definición formal.

## Consultas de producción

| Campo | Entrada | Acceso | Comportamiento |
|---|---|---|---|
| `productos(filtro)` | tipo, variedad, texto | Público | Lista catálogo activo, filtros opcionales y precio de dominio calculado. |
| `producto(id)` | ID | Público | Devuelve producto o `null` si no existe. |
| `variedades` | — | Público | Devuelve variedades disponibles del catálogo. |
| `pedidos(mesa)` | mesa opcional | Público, como la ruta actual | Lista pedidos ordenados por id descendente. |
| `pedido(id)` | ID | Público, como la ruta actual | Devuelve pedido con items o `null`. |
| `resenas` | — | Público | Lista reseñas nuevas primero. |
| `reporteFacturacion` | — | Público, como la ruta actual | Importe y cantidad de pedidos. |
| `reporteCantidadVendida` | — | Público, como la ruta actual | Unidades agrupadas por tipo. |
| `reporteMasVendido` | — | Público, como la ruta actual | Producto con más unidades o `null`. |
| `reporteTicketPromedio` | — | Público, como la ruta actual | Promedio por pedido. |
| `reporteVentasPorVariedad(variedad)` | variedad | Público, como la ruta actual | Ventas agrupadas por producto para variedad válida. |
| `usuarios` | — | `admin` | Usuarios sin contraseñas ni secretos. |
| `yo` | — | Público; `null` sin sesión | Identidad de la cookie de sesión actual. |
| `diagnostico` | — | `admin`, como la ruta actual | Datos de diagnóstico no sensibles, sin secretos ni stack traces. |

## Mutaciones de producción

| Campo | Entrada | Acceso | Resultado |
|---|---|---|---|
| `login` | username, password | Público con protección CSRF/origen | Usuario público y cookie `sid`; actualiza cookie CSRF. Errores de credenciales genéricos. |
| `logout` | — | Sesión actual | Invalida sesión del servidor y limpia cookie; devuelve confirmación. |
| `crearPedido` | mesa, cliente, items (productoId y cantidad) | Público con CSRF | Pedido con total calculado por servicio. |
| `cambiarEstadoPedido` | id, estado | Público con CSRF, como la ruta actual | Pedido actualizado o error de no encontrado/validación. |
| `crearResena` | autor, texto, calificación | Público con CSRF | Reseña creada. Entradas inválidas producen `BAD_USER_INPUT`. |
| `eliminarResena` | id | `admin` exclusivamente | Reseña eliminada; sin sesión/rol, `FORBIDDEN`. |
| `crearProducto` | campos del producto | `admin` | Producto creado; duplicado produce error de conflicto controlado. |
| `actualizarProducto` | id y cambios | `admin` | Producto actualizado o `null`/error no encontrado coherente con la UI. |
| `eliminarProducto` | id | `admin` | Baja lógica (`activo=false`) o resultado no encontrado. |
| `actualizarUsuario` | id y campos permitidos | `admin` | Usuario actualizado; sin contraseña en respuesta. |
| `cambiarContrasena` | contraseña nueva | `admin` | Contraseña actualizada; respuesta nunca incluye su valor/hash. |
| `probarConexion` | host | `admin` | Host se valida contra allowlist existente y retorna salida segura. |

## Operaciones reservadas para pruebas

SDL de test extiende el tipo `Mutation` únicamente bajo `NODE_ENV=test`:

| Campo | Entrada | Resultado |
|---|---|---|
| `resetear` | — | Deja la base en estado inicial determinista. |
| `sembrar` | — | Carga fixtures deterministas para test/E2E. |

Estas operaciones deben fallar como campos desconocidos en esquema de
producción. No se mantienen resolvers ni campos de prueba en el SDL de
producción.

## Contrato de transporte y seguridad

- GraphQL acepta solicitudes HTTP `POST` con `Content-Type: application/json`
  y cuerpo `{ "query": "...", "variables": { ... } }`.
- Todas las mutaciones requieren cookie de sesión cuando la operación lo
  exige, token anti-CSRF enviado en `X-CSRF-Token` que coincida con la cookie
  `csrf`, y origen permitido.
- La política de autorización de cada operación mantiene el middleware de su
  ruta actual, salvo `eliminarResena`, que requiere `admin` por decisión de la
  especificación. Por tanto, pedidos y reportes conservan su acceso público
  actual y las operaciones administrativas conservan su acceso de
  administrador.
- La cookie `sid` conserva las banderas actuales (`HttpOnly`, `SameSite=Lax`,
  `Secure` en producción); la cookie CSRF se mantiene legible para el cliente.
- `GET /api/salud` sigue respondiendo con su contrato actual.
- `POST /api/admin/subir-archivo` y la publicación estática `/uploads/` se
  mantienen con validación, autorización, límites y errores actuales.
- El resto de rutas REST de negocio devuelve no encontrado después de la
  migración; no hay fallback REST.
- Validación Zod se traduce a `errors[].extensions.code = BAD_USER_INPUT`;
  fallos de autenticación/autorización usan códigos seguros; excepciones
  internas no exponen SQL, stack traces, secretos ni credenciales.
- Se rechazan consultas que superen profundidad 8, más de 10 alias o costo
  computado 1000. No se recortan resultados de las operaciones actuales.

## Mapa de compatibilidad

El inventario de las rutas Express actuales se traduce una a una: catálogo,
pedidos, autenticación/sesión, comentarios, reportes, usuarios/productos
administrativos y diagnóstico. Las rutas CSRF auxiliares desaparecen tras
integrar la entrega del token a la carga del frontend; salud, subida de imagen
y serving de archivos son las únicas excepciones HTTP.
