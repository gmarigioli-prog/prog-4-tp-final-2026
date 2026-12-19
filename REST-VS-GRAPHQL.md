# REST vs. GraphQL: Cafetería Origen

El TP4 expone una API REST organizada en rutas y recursos. El TP Final proyecta una API GraphQL sobre Cafetería Origen: el cliente declarará los campos que necesita mediante un schema y operaciones. GraphQL es una arquitectura objetivo del TP Final; no implica que el schema ya esté integrado.

## Comparativa

| Aspecto | REST del TP4 | GraphQL del TP Final |
| --- | --- | --- |
| Endpoints | Rutas por recurso y acción, por ejemplo `GET /api/productos`, `GET /api/pedidos/:id` y `PATCH /api/pedidos/:id/estado`. | Normalmente un endpoint GraphQL, con operaciones `query` para lectura y `mutation` para cambios, definidas por el schema. |
| Selección de datos | La forma de la respuesta la define cada endpoint; una respuesta puede incluir más datos de los que una pantalla necesita. | El cliente solicita campos concretos y puede combinar relaciones en una operación; evita datos sobrantes, siempre que el schema y los resolvers estén diseñados adecuadamente. |
| Overfetching / underfetching | Puede haber overfetching si un endpoint devuelve campos innecesarios o underfetching si la pantalla debe llamar a varios endpoints. | Reduce ambos problemas al permitir seleccionar campos y relaciones en una consulta; no elimina el costo de resolverlos ni sustituye límites de complejidad. |
| Versionado | Es habitual versionar rutas o contratos, por ejemplo `/api/v1`, cuando hay cambios incompatibles. | Suele evolucionar el schema de forma aditiva, deprecando campos antes de retirarlos; los cambios incompatibles requieren coordinación y política explícita. |
| Caché HTTP | `GET` identifica recursos por URL y aprovecha directamente cachés HTTP, `ETag` y `Cache-Control`. | Las operaciones suelen enviarse por `POST`, por lo que la caché HTTP compartida es menos directa. Puede usarse `GET` para queries seguras, consultas persistidas y caché normalizada del cliente. |
| Errores | Usa códigos HTTP y un cuerpo de error asociado al endpoint; conviene mantener una estructura estable. | La respuesta puede incluir `data` y `errors` a la vez; los errores deben exponer códigos estables en `extensions.code` sin filtrar detalles internos ni stack traces. |
| Validación | Se validan parámetros, query strings y cuerpos por endpoint, incluyendo tipos, rangos y reglas de negocio. | El schema valida estructura y tipos de la operación; los resolvers deben validar argumentos y reglas de negocio, por ejemplo con Zod cuando corresponda. |
| Seguridad | Aplicar autenticación, autorización, validación, límites de tamaño y controles apropiados a cada ruta y método. | Además de autenticación y autorización por campo/operación, limitar introspección y sugerencias en producción, alias, profundidad a 6, costo, batching a 5 y cuerpo HTTP a 100 KB. |

## Ejemplos de uso

**Conviene REST** cuando se opera sobre un recurso conocido, como consultar un producto por `GET /api/productos/:id`, cuando interesa aprovechar caché HTTP estándar o cuando el consumidor necesita un contrato simple y estable por endpoint.

**Conviene GraphQL** cuando una pantalla necesita, por ejemplo, datos concretos de un pedido y sus ítems en una sola operación, o cuando varios clientes necesitan distintas selecciones de campos sin crear un endpoint REST nuevo para cada combinación. La operación debe seguir sujeta a límites de autorización y costo.

La elección no es excluyente: REST puede seguir siendo adecuado para recursos y operaciones simples, mientras GraphQL resuelve necesidades de consulta compuesta. En ambos casos se requieren contratos documentados, validación en servidor, errores previsibles y controles de acceso.