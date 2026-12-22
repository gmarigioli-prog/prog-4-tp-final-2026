# Reflexión de seguridad GraphQL: fallas 25 a 32

La migración a GraphQL no vuelve segura una API por sí sola. El servidor debe
limitar qué información puede descubrirse, cuánto trabajo puede pedir una
operación y qué campos puede leer cada rol. Esta revisión distingue las
protecciones que existen de las brechas que aún requieren cambios. Las
referencias describen el código y los tests del proyecto.

## 25. Introspección abierta en producción

**Riesgo.** La introspección puede revelar tipos, campos, relaciones y
operaciones que facilitan el reconocimiento de la API. Aunque el schema no
reemplace controles de acceso, exponerlo amplía la información disponible para
un atacante.

**Medidas tomadas.** El schema de producción se carga desde
`src/graphql/schema.graphql`; las mutaciones de preparación `resetear` y
`sembrar` se agregan únicamente cuando `NODE_ENV=test`. Esta separación evita
que esas operaciones de prueba formen parte del schema cargado en producción.

**Reflexión y estado.** Separar los schemas de producción y pruebas reduce la
exposición accidental de funciones de preparación, pero no equivale a
desactivar la introspección. `src/app.ts` no configura explícitamente
`introspection: false` cuando `NODE_ENV=production` ni hay una prueba que
compruebe ese comportamiento en producción. La protección depende del valor
predeterminado de Apollo y no se considera verificada por el proyecto. Para
cubrirla de manera explícita falta configurar la introspección por entorno y
probar que una consulta `__schema` se rechaza en producción.

**Evidencia:** `src/app.ts`; `tests/integracion/esquema-pruebas.test.ts`.

## 26. Abuso de alias y rate limit contado por intento

**Riesgo.** Alias repetidos permiten ejecutar el mismo campo varias veces en
una operación. En una mutación, varios alias de `login` pueden comprobar
distintas credenciales aunque lleguen en un solo POST.

**Medidas tomadas.** `src/graphql/seguridad.ts` cuenta alias y rechaza más de
10 por operación. `src/routes/auth.routes.ts` aplica un rate limit de cinco
solicitudes fallidas en 15 minutos al endpoint GraphQL cuando detecta una
mutación de login. Los errores superan el rate limiter como una sola petición
HTTP.

**Reflexión y estado.** El tope de alias limita el tamaño de la operación, y
el rate limit dificulta la fuerza bruta entre solicitudes. Sin embargo, el
contador no se incrementa por cada resolver `login`: una operación con hasta
10 alias puede ejecutar varios intentos antes de contabilizarse como una
solicitud. Por eso la corrección es parcial respecto del riesgo descrito. Los
tests existentes verifican el máximo de alias y los intentos fallidos
repetidos, pero no que cada ejecución de `login` en una misma operación
consuma un intento. Falta limitar o contabilizar cada intento individual,
además de conservar el límite de alias.

**Evidencia:** `src/graphql/seguridad.ts`; `src/routes/auth.routes.ts`;
`tests/integracion/seguridad-graphql.test.ts`;
`tests/seguridad-fuerza-bruta.test.ts`.

## 27. Consultas demasiado profundas

**Riesgo.** Relaciones anidadas repetidas pueden multiplicar el trabajo de
resolvers y base de datos. El schema por sí solo no limita la profundidad de
una consulta.

**Medidas tomadas.** Un middleware recorre las selecciones y fragmentos de la
operación antes de ejecutarla. Rechaza con HTTP `400` y
`GRAPHQL_VALIDATION_FAILED` las consultas cuya profundidad supera 8.

**Reflexión y estado.** El límite evita profundidad arbitraria, pero no cumple
el máximo de 6 indicado para este control: los niveles 7 y 8 aún se admiten.
La prueba actual verifica que se rechace una consulta que excede el límite
implementado, no la frontera requerida de 6/7. La protección es parcial;
falta reducir el umbral a 6 y agregar pruebas de frontera para profundidad 6
(permitida) y 7 (rechazada).

**Evidencia:** `src/graphql/seguridad.ts`;
`tests/integracion/seguridad-graphql.test.ts`.

## 28. Consultas costosas y listas sin límite

**Riesgo.** Una operación poco profunda también puede solicitar muchas
selecciones o listas grandes, aumentando CPU, memoria y consultas a PostgreSQL.

**Medidas tomadas.** El middleware de complejidad asigna costo 1 por campo y
rechaza operaciones con costo total superior a 1000. Las listas GraphQL de
productos, pedidos y reseñas admiten `limite`, con valor predeterminado 50 y
rango permitido de 1 a 100. Los servicios agregan `LIMIT` parametrizado a las
consultas SQL; los límites inválidos devuelven `BAD_USER_INPUT`.

**Reflexión y estado.** Los límites SQL acotan la cantidad de filas devueltas y
el costo evita selecciones ilimitadas, pero el cálculo de costo es uniforme:
no pondera campos caros ni multiplica el costo por la cardinalidad de listas.
El límite de resultados es una defensa complementaria, no un análisis
completo de complejidad. Las pruebas unitarias cubren límites de listas y
existe una prueba de integración para productos; las listas de pedidos y
reseñas también deben verificarse con la base de datos. Para cerrar la brecha
conviene incorporar pesos/cardinalidad al cálculo de costo y mantener los
máximos de paginación.

**Evidencia:** `src/graphql/seguridad.ts`;
`src/graphql/resolvers/consulta.ts`; `src/services/catalogo.service.ts`;
`src/services/pedidos.service.ts`; `src/services/comentarios.service.ts`;
`tests/resolutores/consulta.test.ts`;
`tests/integracion/seguridad-graphql.test.ts`.

## 29. Batching sin límite

**Riesgo.** Un array de operaciones en un único POST puede multiplicar el
trabajo por solicitud y dificultar el conteo de límites o intentos.

**Medidas tomadas.** Apollo se configura con
`allowBatchedHttpRequests: false`; no se admite batching parcial ni de cinco
operaciones. La suite de integración envía un array y comprueba su rechazo con
HTTP `400`.

**Reflexión y estado.** Deshabilitarlo por completo es más estricto que
permitir un máximo de cinco y elimina esta vía de agrupación de operaciones.
El límite no sustituye al rate limit de resolvers: una operación GraphQL
individual aún puede contener múltiples campos y alias, que se controlan por
separado.

**Evidencia:** `src/app.ts`;
`tests/integracion/seguridad-graphql.test.ts`.

## 30. Autorización ausente en campos relacionados

**Riesgo.** Proteger una consulta raíz no basta si un campo anidado permite
alcanzar datos de pedidos o productos sin volver a comprobar el permiso.

**Medidas tomadas.** `Query.pedidos` exige sesión y rol de personal. También
requieren rol de personal los resolvers de `items` en `Pedido`,
`PedidoConItems` y `PedidoSeguimiento`, además de `PedidoItem.producto`. El
seguimiento público por `pedido(id)` mantiene disponibles únicamente sus
campos básicos si quien consulta no tiene permisos.

**Reflexión y estado.** La decisión evita exponer relaciones sensibles por
una ruta alternativa y pone la autorización junto al campo que protege. Las
pruebas unitarias verifican el rechazo anónimo; la integración contempla
anónimo, cliente y personal para comprobar `UNAUTHENTICATED`, `FORBIDDEN` y
acceso permitido. La política no verifica propiedad individual del pedido:
los ítems son información de personal, no datos privados ligados a una cuenta
de cliente.

**Evidencia:** `src/graphql/seguridad.ts`;
`src/graphql/resolvers/consulta.ts`; `src/graphql/resolvers/pedido.ts`;
`tests/resolutores/pedido.test.ts`;
`tests/integracion/pedidos-publicos.test.ts`.

## 31. Mensajes que filtran nombres del schema

**Riesgo.** Las sugerencias de campos (“¿Quisiste decir…?”) pueden revelar
nombres válidos incluso cuando la consulta solicitó un campo inexistente.
Ocultar la introspección no necesariamente elimina estas sugerencias.

**Medidas tomadas.** El `formatError` de Apollo sustituye los mensajes de
`INTERNAL_SERVER_ERROR` por un texto genérico y no expone trazas ni detalles
internos.

**Reflexión y estado.** Esa normalización protege errores internos, pero no
oculta las sugerencias generadas durante la validación del schema. No hay
configuración condicional por entorno ni prueba de un campo mal escrito en
producción. Este control sigue pendiente: falta suprimir sugerencias o
normalizar errores de validación en producción y comprobar que la respuesta
no contiene nombres de campos existentes.

**Evidencia:** `src/app.ts`; `tests/integracion/seguridad-graphql.test.ts`
(cubre errores internos, no sugerencias de validación).

## 32. Tamaño de petición sin límite suficiente

**Riesgo.** Un documento GraphQL demasiado grande consume memoria y tiempo de
parseo antes de que se apliquen los límites de profundidad o complejidad.

**Medidas tomadas.** Los parsers JSON y URL-encoded montados en `/graphql`
usan un máximo de `100kb`, antes de que el cuerpo llegue al middleware de
GraphQL. El parser general de otras rutas conserva su propio límite de 1 MB.
La prueba HTTP confirma que un cuerpo mayor al límite GraphQL recibe `413`.

**Reflexión y estado.** Limitar el cuerpo en la capa HTTP protege antes del
parseo GraphQL y cubre los dos formatos de cuerpo aceptados por Express. La
prueba verifica la aceptación de un cuerpo menor y el rechazo de uno mayor;
el límite debe mantenerse específico a `/graphql` para no cambiar
innecesariamente el comportamiento de otras rutas.

**Evidencia:** `src/app.ts`; `tests/integracion/transporte-graphql.test.ts`.

## Resumen

| Falla | Estado actual |
|---|---|
| 25. Introspección en producción | Parcial: schemas de test separados; falta desactivación explícita y prueba de producción. |
| 26. Alias y rate limit por intento | Parcial: máximo 10 alias y rate limit por petición; falta contar cada intento de login dentro de una operación. |
| 27. Profundidad | Parcial: máximo actual 8; el control esperado requiere máximo 6. |
| 28. Costo y listas | Parcial: costo 1000 y listas limitadas; costo aún no pondera campos/cardinalidad. |
| 29. Batching | Protegido: batching HTTP deshabilitado y rechazo probado. |
| 30. Autorización por campo | Protegido para campos de pedidos e ítems descritos; seguimiento básico público por decisión. |
| 31. Sugerencias del schema | Pendiente: se normalizan errores internos, no las sugerencias de validación. |
| 32. Tamaño del cuerpo | Protegido: límite GraphQL de 100 KB y rechazo HTTP `413` probado. |

Las referencias de pruebas indican cobertura existente; no implican que todas
las suites de integración se hayan ejecutado en cada entorno. La configuración
de producción debe verificarse además de las pruebas locales.
