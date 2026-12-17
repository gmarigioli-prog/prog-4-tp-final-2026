<!--
Informe de impacto de sincronización
- Cambio de versión: 1.0.0 -> 1.1.0 (se amplían de forma sustancial las
  reglas de pruebas y arquitectura con TDD obligatorio y localización al español).
- Principios modificados: Behavior Compatibility -> Compatibilidad del
  comportamiento; GraphQL as an Intermediary -> GraphQL como intermediario;
  Existing Tests as Contracts -> TDD y pruebas como contratos;
  Security Parity -> Paridad de seguridad;
  Incremental, Verifiable Migration -> Migración incremental y verificable.
- Secciones agregadas: ninguna.
- Secciones eliminadas: ninguna.
- Pendientes: confirmar la fecha original de ratificación; especificar la
  migración de GraphQL como una funcionalidad mediante Spec Kit.
-->

# Constitución de Cafetería Origen

## Principios fundamentales

### I. Compatibilidad del comportamiento
Toda funcionalidad existente visible para usuarios y todo comportamiento
documentado de la API DEBE conservarse durante y después de los cambios
arquitectónicos. Cualquier cambio de comportamiento, contrato o flujo de
usuario requiere aprobación explícita en la especificación de la funcionalidad,
incluido su impacto y plan de migración; no DEBE introducirse como efecto
secundario de trasladar código a GraphQL.

### II. GraphQL como intermediario
GraphQL DEBE proporcionar la capa de consultas y mutaciones utilizada por el
frontend durante la migración y delegar las operaciones de negocio a la capa de
servicios existente. Los resolvers NO DEBEN duplicar reglas de negocio ni
acceder directamente a la base de datos. Los endpoints REST existentes DEBEN
seguir siendo compatibles mientras haya consumidores o pruebas que dependan
de ellos; su retiro requiere aprobación explícita y un plan de migración
compatible con versiones anteriores.

### III. TDD y pruebas como contratos
Todo cambio DEBE seguir el ciclo TDD: escribir primero una prueba automatizada
que falle por la conducta esperada, implementar únicamente lo necesario para
hacerla pasar y luego refactorizar manteniendo las pruebas en verde. Esto
también aplica a cambios de esquema, resolvers y cliente. Si la conducta no
puede comprobarse directamente, la prueba DEBE validar el contrato o artefacto
observable más cercano. Las pruebas funcionales existentes DEBEN seguir
pasando y NO DEBEN eliminarse, debilitarse ni reescribirse para acomodar la
migración. Solo pueden cambiarse para corregir un defecto demostrado, siempre
que la conducta equivalente siga cubierta. Las operaciones nuevas de GraphQL
DEBEN probar su comportamiento, autorización y errores pertinentes.

### IV. Paridad de seguridad
GraphQL DEBE preservar las garantías de seguridad de la aplicación existente,
incluidas autenticación, autorización, comportamiento de sesión, validación
de entradas, protecciones CSRF cuando correspondan y manejo seguro de errores.
Cada resolver DEBE aplicar las mismas reglas de acceso que la operación que
expone; la visibilidad del esquema no constituye autorización.

### V. Migración incremental y verificable
La migración DEBE avanzar en pasos pequeños y revisables. Cada paso DEBE
preservar el comportamiento vigente, pasar las pruebas existentes pertinentes
y agregar pruebas enfocadas para la nueva conducta de GraphQL. Los cambios
DEBEN ser reversibles cuando sea práctico y los errores DEBEN informarse, no
ocultarse mediante comportamientos alternativos silenciosos.

## Restricciones de arquitectura

El proyecto usa TypeScript, Express, PostgreSQL y un frontend estático.
GraphQL DEBE integrarse con esta arquitectura sin reemplazar la capa de
servicios ni cambiar la propiedad de los datos. El esquema es el contrato
entre el frontend y la capa GraphQL; los resolvers adaptan ese contrato a los
servicios existentes. Los nombres de dominio, operaciones, tipos GraphQL,
pruebas, archivos y documentación nuevos o modificados DEBEN estar en español
y seguir las convenciones establecidas por el proyecto. Se conservan los
nombres exigidos por tecnologías, bibliotecas y protocolos externos, así como
los contratos públicos existentes, salvo que su cambio tenga aprobación y un
plan de migración documentados en la especificación.

## Flujo de desarrollo

Antes de implementar, la especificación DEBE inventariar las funcionalidades
existentes, operaciones REST, reglas de autorización pertinentes y pruebas
afectadas. Para cada cambio, la prueba que demuestra el requisito DEBE
escribirse y ejecutarse antes de la implementación, confirmando el fallo
esperado. La batería funcional existente DEBE ejecutarse como línea base y
después de la migración; toda conducta nueva DEBE tener pruebas enfocadas.
Las revisiones DEBEN verificar TDD, compatibilidad del comportamiento,
reutilización de la capa de servicios, paridad de seguridad, localización y
que ninguna prueba existente se haya debilitado para obtener un resultado
exitoso.

## Gobernanza

Esta constitución rige las especificaciones, los planes, la implementación y
las revisiones de funcionalidades. Toda enmienda DEBE incluirse en un cambio
revisado que indique su motivo e impacto. Cada enmienda DEBE actualizar la
versión y la fecha de modificación: MAJOR para cambios incompatibles o
eliminaciones de principios; MINOR para principios nuevos o ampliaciones
materiales; PATCH para aclaraciones que no cambien requisitos. Antes de
implementar, todo conflicto con estos principios DEBE resolverse mediante una
enmienda aprobada o una revisión del alcance de la funcionalidad. El
cumplimiento se verifica durante la planificación y la revisión de código,
incluidos los resultados de pruebas y los impactos de compatibilidad.

**Versión**: 1.1.0 | **Ratificada**: TODO(RATIFICATION_DATE): fecha original de adopción desconocida | **Última enmienda**: 2026-12-17
