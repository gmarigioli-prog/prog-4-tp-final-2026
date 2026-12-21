# Matriz de migración de pruebas

**Propósito**: Trazar cada caso funcional y de seguridad existente hasta el
contrato y el archivo de prueba que lo conserva después de migrar el
transporte.
**Fuente**: Nombres y ubicaciones actuales en `tests/*.test.ts`.
**Regla de aceptación**: Ningún caso se elimina ni pierde aserciones; el cambio
de REST a GraphQL modifica solo el transporte y las aserciones necesariamente
ligadas al formato anterior. Los casos estáticos y de recursos preservados
mantienen su intención original.

| ID | Caso existente | Contrato/resultado conservado | Destino de migración |
|---|---|---|---|
| PED-01 | `tests/pedidos.test.ts:10` — POST pedido calcula total | `Mutation.crearPedido`; total calculado por servicio | `tests/pedidos.test.ts` |
| PED-02 | `tests/pedidos.test.ts:32` — total suma precio por cantidad | `Mutation.crearPedido`; regla de cálculo de negocio | `tests/pedidos.test.ts` |
| PED-03 | `tests/pedidos.test.ts:45` — lista pedidos | `Query.pedidos`; orden y datos existentes | `tests/pedidos.test.ts` |
| PED-04 | `tests/pedidos.test.ts:52` — pedido con items | `Query.pedido(id)`; relación con items | `tests/pedidos.test.ts` |
| PED-05 | `tests/pedidos.test.ts:68` — actualizar estado | `Mutation.cambiarEstadoPedido`; estado persiste | `tests/pedidos.test.ts` |
| PED-06 | Caso nuevo FR-017 — rechazar pedido sin mesa | `Mutation.crearPedido`; `mesa` ausente o `null` produce `BAD_USER_INPUT` y no crea pedido | `tests/resolutores/pedido.test.ts` y `tests/integracion/pedidos-publicos.test.ts` |
| PED-07 | Caso nuevo FR-017 — rechazar pedido sin cliente | `Mutation.crearPedido`; `cliente` ausente o `null` produce `BAD_USER_INPUT` y no crea pedido | `tests/resolutores/pedido.test.ts` y `tests/integracion/pedidos-publicos.test.ts` |
| PRO-01 | `tests/productos.test.ts:11` — catálogo completo | `Query.productos`; mismos productos activos | `tests/productos.test.ts` |
| PRO-02 | `tests/productos.test.ts:18` — tres orígenes y pastelería | `Query.productos`; contenido de catálogo | `tests/productos.test.ts` |
| PRO-03 | `tests/productos.test.ts:28` — filtro espresso | `Query.productos(filtro)`; tipo | `tests/productos.test.ts` |
| PRO-04 | `tests/productos.test.ts:35` — filtro pastelería | `Query.productos(filtro)`; tipo | `tests/productos.test.ts` |
| PRO-05 | `tests/productos.test.ts:41` — filtro variedad Colombia | `Query.productos(filtro)`; variedad | `tests/productos.test.ts` |
| PRO-06 | `tests/productos.test.ts:48` — cálculo de precio | `Query.productos`; precio del servicio | `tests/productos.test.ts` |
| PRO-07 | `tests/productos.test.ts:56` — precios acordados en catálogo | `Query.productos`; precios existentes | `tests/productos.test.ts` |
| PRO-08 | `tests/productos.test.ts:69` — producto por ID | `Query.producto(id)` | `tests/productos.test.ts` |
| PRO-09 | `tests/productos.test.ts:78` — producto inexistente | `Query.producto(id)`; resultado de no encontrado | `tests/productos.test.ts` |
| AUT-01 | `tests/auth.test.ts:24` — login válido | `Mutation.login`; identidad y cookie de sesión | `tests/auth.test.ts` |
| AUT-02 | `tests/auth.test.ts:33` — identidad de sesión | `Query.yo`; identidad actual | `tests/auth.test.ts` |
| AUT-03 | `tests/auth.test.ts:45` — password incorrecto | `Mutation.login`; rechazo genérico | `tests/auth.test.ts` |
| AUT-04 | `tests/auth.test.ts:51` — usuario inexistente | `Mutation.login`; rechazo genérico | `tests/auth.test.ts` |
| AUT-05 | `tests/auth.test.ts:56` — `yo` sin sesión responde 401 | `Query.yo`; error `UNAUTHENTICATED` equivalente | `tests/auth.test.ts` |
| AUT-06 | `tests/auth.test.ts:61` — logout responde correctamente | `Mutation.logout`; sesión/cookie invalidadas según contrato | `tests/auth.test.ts` |
| REP-01 | `tests/reportes.test.ts:10` — facturación | `Query.reporteFacturacion` | `tests/reportes.test.ts` |
| REP-02 | `tests/reportes.test.ts:17` — facturación crece con pedido | `Query.reporteFacturacion` tras `Mutation.crearPedido` | `tests/reportes.test.ts` |
| REP-03 | `tests/reportes.test.ts:51` — cantidad por tipo | `Query.reporteCantidadVendida` | `tests/reportes.test.ts` |
| REP-04 | `tests/reportes.test.ts:57` — producto más vendido | `Query.reporteMasVendido` | `tests/reportes.test.ts` |
| REP-05 | `tests/reportes.test.ts:66` — ventas por variedad | `Query.reporteVentasPorVariedad(variedad)` | `tests/reportes.test.ts` |
| REP-06 | `tests/reportes.test.ts:74` — página principal servida | Recurso estático conservado | `tests/reportes.test.ts` |
| REP-07 | `tests/reportes.test.ts:80` — panel servido | Recurso estático conservado | `tests/reportes.test.ts` |
| REP-08 | `tests/reportes.test.ts:85` — salud | `GET /api/salud` conservado | `tests/reportes.test.ts` |
| BF-01 | `tests/seguridad-fuerza-bruta.test.ts:33` — intentos repetidos limitados | `Mutation.login`; rate limit vigente | `tests/seguridad-fuerza-bruta.test.ts` |
| BF-02 | `tests/seguridad-fuerza-bruta.test.ts:63` — login válido después de bloqueo | `Mutation.login`; recuperación vigente | `tests/seguridad-fuerza-bruta.test.ts` |
| AL-01 | `tests/seguridad-login.test.ts:40` — mensajes genéricos | `Mutation.login`; no enumeración | `tests/seguridad-login.test.ts` |
| AL-02 | `tests/seguridad-login.test.ts:58` — payload SQL no aceptado | `Mutation.login`; consulta autenticada segura | `tests/seguridad-login.test.ts` |
| AL-03 | `tests/seguridad-login.test.ts:72` — comentario SQL no aceptado | `Mutation.login`; consulta autenticada segura | `tests/seguridad-login.test.ts` |
| SEG-01 | `tests/seguridad.test.ts:167` — búsqueda no ampliable con SQL | `Query.productos(filtro)` | `tests/seguridad.test.ts` |
| SEG-02 | `tests/seguridad.test.ts:182` — filtro de variedad no ampliable con SQL | `Query.productos(filtro)` | `tests/seguridad.test.ts` |
| SEG-03 | `tests/seguridad.test.ts:196` — filtro de mesa no ampliable con SQL | `Query.pedidos(mesa)` | `tests/seguridad.test.ts` |
| SEG-04 | `tests/seguridad.test.ts:210` — reporte no filtra otras tablas con UNION | `Query.reporteVentasPorVariedad(variedad)` | `tests/seguridad.test.ts` |
| SEG-05 | `tests/seguridad.test.ts:232` — no conectar como superusuario | Configuración/persistencia; no depende del transporte | `tests/seguridad.test.ts` |
| SEG-06 | `tests/seguridad.test.ts:252` — errores no devuelven HTML sin escapar | Errores GraphQL normalizados; respuesta segura | `tests/seguridad.test.ts` |
| SEG-07 | `tests/seguridad.test.ts:263` — error de login no devuelve HTML sin escapar | `Mutation.login`; mensaje seguro | `tests/seguridad.test.ts` |
| SEG-08 | `tests/seguridad.test.ts:273` — cliente no inserta datos con `innerHTML` | Seguridad del frontend estático conservada | `tests/seguridad.test.ts` |
| SEG-09 | `tests/seguridad.test.ts:306` — protección CSRF de la creación de pedidos | `Mutation.crearPedido`; Apollo `csrfPrevention` y token doble: cookie `csrf` y `X-CSRF-Token` coincidentes requeridos; sin token se rechaza | `tests/seguridad.test.ts` y `tests/integracion/seguridad-graphql.test.ts`; se comprueba `SameSite=Lax` en `sid` y `csrf`; `login` conserva su excepción al token doble y la subida preservada también lo exige |
| SEG-10 | `tests/seguridad.test.ts:357` — cantidades negativas rechazadas | `Mutation.crearPedido`; `BAD_USER_INPUT` | `tests/seguridad.test.ts` |
| SEG-11 | `tests/seguridad.test.ts:384` — cantidades no numéricas rechazadas | `Mutation.crearPedido`; `BAD_USER_INPUT` | `tests/seguridad.test.ts` |
| SEG-12 | `tests/seguridad.test.ts:405` — texto de reseña excesivo rechazado | `Mutation.crearResena`; sesión activa y texto sobre 500 rechazado con `BAD_USER_INPUT` | `tests/seguridad.test.ts` y `tests/resolutores/resena.test.ts` |
| SEG-13 | `tests/seguridad.test.ts:425` — archivos ejecutables/path traversal rechazados | `POST /api/admin/subir-archivo` y `/uploads/` conservados | `tests/seguridad.test.ts` |
| SEG-14 | `tests/seguridad.test.ts:488` — passwords no se guardan en texto plano | Servicios de usuario/login conservados | `tests/seguridad.test.ts` |
| SEG-15 | `tests/seguridad.test.ts:505` — banderas de cookie de sesión | `Mutation.login`; cookie `sid` conservada | `tests/seguridad.test.ts` |
| SEG-16 | `tests/seguridad.test.ts:532` — ID de sesión aleatorio | `Mutation.login`; creación de sesión conservada | `tests/seguridad.test.ts` |
| SEG-17 | `tests/seguridad.test.ts:557` — logout invalida sesión en servidor | `Mutation.logout` y `Query.yo` | `tests/seguridad.test.ts` |
| SEG-18 | `tests/seguridad.test.ts:582` — rol no admin no entra al panel | Operaciones administrativas; autorización por rol | `tests/seguridad.test.ts` |
| SEG-19 | `tests/seguridad.test.ts:601` — usuario no se asigna rol admin a sí mismo | `Mutation.actualizarUsuario`; autorización/validación | `tests/seguridad.test.ts` |
| SEG-20 | `tests/seguridad.test.ts:631` — conexión no ejecuta comando inyectado | `Mutation.probarConexion`; allowlist y ejecución segura | `tests/seguridad.test.ts` |
| SEG-21 | `tests/seguridad.test.ts:650` — conexión no ejecuta comando encadenado | `Mutation.probarConexion`; allowlist y ejecución segura | `tests/seguridad.test.ts` |
| SEG-22 | `tests/seguridad.test.ts:675` — diagnóstico no expone secretos | `Query.diagnostico`; autorización y salida segura | `tests/seguridad.test.ts` |
| SEG-23 | `tests/seguridad.test.ts:700` — API no devuelve stack traces | Errores GraphQL normalizados | `tests/seguridad.test.ts` |
| SEG-24 | `tests/seguridad.test.ts:715` — cabeceras de seguridad | Express/Helmet; comportamiento HTTP conservado | `tests/seguridad.test.ts` |
| PUB-01 | Caso nuevo FR-001 — login desde el flujo público de reseñas | Visitante inicia sesión, vuelve al formulario y publica; credenciales inválidas conservan mensaje genérico | `tests/auth.test.ts`, `tests/resolutores/usuario.test.ts` y `e2e/sitio-publico.spec.ts` |
| RES-01 | Requisito nuevo C4 — crear reseña sin sesión | `Mutation.crearResena` devuelve `UNAUTHENTICATED`; el sitio público permite autenticarse y reintentar | `tests/resolutores/resena.test.ts`, `tests/integracion/resenas.test.ts` y `e2e/sitio-publico.spec.ts` |
| RES-02 | Requisito nuevo C4 — campos y límites de reseña | Zod exige autor/texto/puntuación; texto 3–500 y puntuación entera 1–5; exceso se rechaza como `BAD_USER_INPUT` | `tests/resolutores/resena.test.ts` y `tests/integracion/resenas.test.ts` |

**Cobertura contabilizada**: 57 casos funcionales y de seguridad existentes,
que se mantienen todos. `PUB-01`, `PED-06`, `PED-07`, `RES-01` y `RES-02`
son casos adicionales acordados; las pruebas adicionales de consultas,
eliminación admin-only, ruta de variedades, presupuesto de consultas y
excepciones HTTP también se añaden sin reemplazar los casos existentes.
