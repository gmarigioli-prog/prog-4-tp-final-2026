# Seguridad GraphQL: fallas 25 a 32

Este documento define cómo observar y mitigar los controles de seguridad previstos para la API GraphQL de Cafetería Origen. Las consultas y ejemplos son ilustrativos y deben verificarse contra el schema y la configuración reales antes de usarlos como evidencia.

## Falla 25: introspección habilitada en producción

- **Descripción del riesgo:** la introspección expone tipos, campos y relaciones del schema, facilitando el reconocimiento de la superficie de la API.
- **Cómo se observa / reproduce:** en un entorno autorizado, enviar una consulta de introspección como `query { __schema { types { name } } }` y comprobar si devuelve el schema.
- **Mitigación esperada:** desactivar introspección en producción y mantenerla disponible solo en entornos controlados cuando sea necesaria.
- **Estado de verificación:** Pendiente de integrar con el schema GraphQL.

## Falla 26: sugerencias de campos habilitadas

- **Descripción del riesgo:** los mensajes de error que sugieren nombres de campos pueden revelar la estructura del schema y campos no documentados.
- **Cómo se observa / reproduce:** consultar, en un entorno autorizado, un campo inexistente y observar si la respuesta sugiere nombres válidos.
- **Mitigación esperada:** desactivar las sugerencias de campos en producción y responder con errores que no revelen detalles internos.
- **Estado de verificación:** Pendiente de integrar con el schema GraphQL.

## Falla 27: cantidad de alias sin límite

- **Descripción del riesgo:** una operación con muchos alias puede repetir resoluciones costosas y aumentar el uso de CPU, conexiones y recursos de datos.
- **Cómo se observa / reproduce:** enviar una operación de prueba con numerosos alias del mismo campo y medir si el servidor aplica un límite o la rechaza.
- **Mitigación esperada:** limitar la cantidad de alias por operación y rechazar solicitudes que excedan el umbral configurado.
- **Estado de verificación:** Pendiente de integrar con el schema GraphQL.

## Falla 28: profundidad de consulta mayor a 6

- **Descripción del riesgo:** consultas profundamente anidadas pueden provocar recorridos extensos de relaciones, consultas costosas o agotamiento de recursos.
- **Cómo se observa / reproduce:** enviar una consulta de prueba con niveles anidados crecientes y comprobar que la profundidad 7 o superior sea rechazada.
- **Mitigación esperada:** limitar la profundidad máxima a 6 niveles y devolver un error controlado al excederla.
- **Estado de verificación:** Pendiente de integrar con el schema GraphQL.

## Falla 29: costo o complejidad sin límites

- **Descripción del riesgo:** incluso una consulta poco profunda puede solicitar grandes listas o combinar campos costosos, degradando la disponibilidad.
- **Cómo se observa / reproduce:** probar consultas con listas, argumentos de cantidad y combinaciones de campos que eleven progresivamente el costo; verificar que se aplique un umbral.
- **Mitigación esperada:** calcular costo o complejidad por operación, imponer un máximo y limitar paginación y cantidades solicitadas.
- **Estado de verificación:** Implementado: costo máximo 1000 y `limite` parametrizado de 1–100 (predeterminado 50) en listas GraphQL de productos, pedidos y reseñas. Pasan pruebas unitarias y de integración para el límite de productos; quedan sin ejecutar los casos de listas de pedidos/reseñas con PostgreSQL.

## Falla 30: batching superior a 5 operaciones

- **Descripción del riesgo:** agrupar muchas operaciones en una petición puede eludir límites por solicitud y multiplicar trabajo de autenticación, resolución y acceso a datos.
- **Cómo se observa / reproduce:** enviar en un entorno autorizado una petición batch con más de cinco operaciones y verificar que se rechace completa o se limite según una política explícita.
- **Mitigación esperada:** permitir como máximo 5 operaciones por petición y aplicar rate limiting también al trabajo que genera cada operación.
- **Estado de verificación:** Pendiente de integrar con el schema GraphQL.

## Falla 31: autorización insuficiente por campo u operación

- **Descripción del riesgo:** proteger solo la entrada raíz puede dejar accesibles campos sensibles mediante otras operaciones o relaciones anidadas. La autenticación por sí sola no concede autorización.
- **Cómo se observa / reproduce:** con roles de prueba distintos, consultar tanto operaciones raíz como campos protegidos anidados y comprobar que cada acceso se autorice según el rol y el recurso.
- **Mitigación esperada:** aplicar autorización en cada operación y campo que lo requiera, verificar propiedad y permisos del recurso, y no depender exclusivamente de controles en la raíz.
- **Estado de verificación:** Implementado para campos de ítems y producto de pedido mediante resolvers propios; el seguimiento básico permanece público. Pruebas unitarias pasan; integración de roles con PostgreSQL pendiente de ejecución en este entorno.

## Falla 32: cuerpo HTTP mayor a 100 KB

- **Descripción del riesgo:** cuerpos excesivos consumen memoria y ancho de banda, y pueden agravar ataques de denegación de servicio antes de ejecutar la consulta.
- **Cómo se observa / reproduce:** en un entorno autorizado, enviar un cuerpo GraphQL que supere 100 KB y confirmar que el servidor lo rechace antes de procesarlo.
- **Mitigación esperada:** limitar el cuerpo HTTP a un máximo de 100 KB y devolver un error controlado para solicitudes mayores.
- **Estado de verificación:** Implementado con parsers JSON y URL-encoded de 100 KB en `/graphql`; la prueba de transporte confirma rechazo HTTP 413 para cuerpos mayores.