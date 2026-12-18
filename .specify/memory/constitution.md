<!--
Informe de impacto de sincronización
- Cambio de versión: 1.2.0 -> 2.0.0 (se redefine de forma incompatible la
  compatibilidad del transporte: REST se reemplaza por GraphQL y se migran sus
  consumidores y pruebas).
- Principios modificados: I. Compatibilidad del comportamiento; II. GraphQL
  como intermediario; III. TDD y pruebas como contratos; V. Migración
  incremental y verificable.
- Secciones agregadas: ninguna. Se ampliaron Architecture Constraints y
  Development Workflow con el alcance y las excepciones de la migración.
- Secciones eliminadas: ninguna.
- Pendientes: confirmar la fecha original de ratificación; especificar la
  migración GraphQL y sus criterios de aceptación.
-->

# Constitución de Cafetería Origen

## Core Principles

### I. Compatibilidad del comportamiento
Toda funcionalidad existente visible para usuarios y toda regla de negocio
DEBE conservarse durante y después de los cambios arquitectónicos. Un cambio
de transporte expresamente aprobado, como la sustitución de REST por GraphQL,
puede cambiar contratos de API y requerir migrar clientes y pruebas; no puede
alterar las funciones de negocio. Cualquier otro cambio de comportamiento o
flujo de usuario requiere aprobación explícita en la especificación, incluido
su impacto y plan de migración.

### II. GraphQL como intermediario
GraphQL DEBE reemplazar la API REST para las funciones de la aplicación:
todas las operaciones de API DEBEN servirse por `POST /graphql`, excepto
`GET /api/salud` y la ruta existente de subida de imágenes, que se conservan.
Las rutas REST restantes DEBEN eliminarse después de migrar sus consumidores.
El frontend, el panel y las pruebas funcionales y de seguridad DEBEN migrarse
al nuevo contrato, conservando las funciones y cobertura previas. Los resolvers
NO DEBEN duplicar reglas de negocio ni acceder directamente a la base de datos;
DEBEN delegar las operaciones a la capa de servicios existente.

### III. TDD y pruebas como contratos
Todo cambio DEBE seguir el ciclo TDD: escribir primero una prueba automatizada
que falle por la conducta esperada, implementar únicamente lo necesario para
hacerla pasar y luego refactorizar manteniendo las pruebas en verde. Esto
también aplica a cambios de esquema, resolvers y cliente. Si la conducta no
puede comprobarse directamente, la prueba DEBE validar el contrato o artefacto
observable más cercano. Las pruebas funcionales existentes DEBEN seguir
pasando después de migrarse. Las pruebas existentes PUEDEN adaptarse para
enviar solicitudes a GraphQL, pero NO DEBEN eliminarse ni debilitarse. La
migración DEBE conservar sus verificaciones funcionales, de seguridad,
autorización y errores; el cambio de transporte no es motivo válido para
eliminar expectativas ni reducir cobertura. Las operaciones de GraphQL DEBEN
probar su comportamiento, autorización, validación y errores pertinentes. Las
mutaciones exclusivas de pruebas DEBEN probarse para confirmar que no se
registren ni ejecuten en producción.

### IV. Paridad de seguridad
GraphQL DEBE preservar las garantías de seguridad de la aplicación existente,
incluidas autenticación, autorización, comportamiento de sesión, validación
de entradas, protecciones CSRF cuando correspondan y manejo seguro de errores.
Cada resolver DEBE aplicar las mismas reglas de acceso que la operación que
expone; la visibilidad del esquema no constituye autorización. La capa de
seguridad GraphQL DEBE limitar profundidad, costo y alias, y normalizar errores
con `formatError` sin filtrar detalles internos. Las mutaciones DEBEN validar
sus entradas con Zod; los errores de validación DEBEN convertirse en errores
GraphQL `BAD_USER_INPUT` con mensajes legibles y sin exponer información
confidencial.

### V. Migración incremental y verificable
La migración DEBE avanzar en pasos pequeños y revisables. Cada paso DEBE
preservar el comportamiento vigente, pasar las pruebas existentes pertinentes
y agregar pruebas enfocadas para la nueva conducta de GraphQL. Las etapas
pueden migrar conjuntamente un consumidor y sus operaciones; el resultado
final NO DEBE conservar rutas REST salvo las excepciones expresamente
indicadas. Los cambios DEBEN ser reversibles cuando sea práctico y los errores
DEBEN informarse, no ocultarse mediante comportamientos alternativos
silenciosos. El arranque documentado con Docker Compose DEBE seguir funcionando
con `docker compose up -d --build`.

## Architecture Constraints

El proyecto usa TypeScript, Express, PostgreSQL y un frontend estático.
GraphQL DEBE integrarse con esta arquitectura sin reemplazar la capa de
servicios ni cambiar la propiedad de los datos. El servidor DEBE usar Apollo
Server 4 (`@apollo/server`) con `expressMiddleware` sobre Express y `graphql`
16; las versiones DEBEN fijarse explícitamente en `package.json`, sin rangos
de versión, y mantenerse compatibles entre sí. TypeScript DEBE compilar con
`strict: true`; el tipo `any` está prohibido, incluidos los resolvers.

El SDL DEBE ser la única fuente de verdad para los esquemas GraphQL. Los tipos
de resolvers DEBEN generarse desde SDL con GraphQL Code Generator y
`@graphql-codegen/typescript-resolvers`; `npm run codegen` DEBE regenerarlos
de forma reproducible. Las mutaciones exclusivas de pruebas también DEBEN
definirse en SDL de pruebas y cargarse únicamente con `NODE_ENV=test`; las
mutaciones `resetear` y `sembrar` NO DEBEN formar parte del esquema ni estar
disponibles en producción.

La implementación DEBE conservar esta estructura, con nombres y artefactos
nuevos en español cuando no sean nombres propios de bibliotecas o protocolos:
`src/graphql/schema.graphql`, `src/graphql/resolvers/` con un archivo por
tipo, `src/graphql/contexto.ts` para el usuario de sesión y los loaders,
`src/graphql/loaders.ts` para DataLoader, y
`src/graphql/seguridad.ts` para los límites de profundidad, costo y alias, así
como `formatError`. Los resolvers DEBEN ser delgados: validar entradas,
comprobar roles y delegar operaciones a `services/`; la lógica de negocio NO
DEBE trasladarse a los resolvers.

GraphQL DEBE adaptarse al esquema de autenticación y sesiones existente. El
contexto DEBE exponer únicamente la identidad de sesión necesaria y los
loaders por petición; los loaders NO DEBEN permitir compartir datos entre
usuarios o solicitudes con permisos diferentes. Docker Compose DEBE conservar
la base de datos con usuario y contraseña propios correspondientes a la falla
24 documentada del proyecto; la migración no DEBE eliminar ni cambiar ese
requisito. También DEBEN conservarse la base de datos, las reglas de negocio,
`services/`, `middleware/sesion.ts`, la cookie de sesión, `GET /api/salud`,
Docker Compose y la ruta actual de subida de imágenes. El sitio y el panel en
`public/js/` DEBEN consumir GraphQL en lugar de las rutas REST retiradas.

## Development Workflow

Antes de implementar, la especificación DEBE inventariar las funcionalidades
existentes, operaciones REST, consumidores, excepciones preservadas, reglas de
autorización pertinentes y pruebas afectadas. Para cada cambio, la prueba que
demuestra el requisito DEBE escribirse y ejecutarse antes de la implementación,
confirmando el fallo esperado. Las pruebas funcionales y de seguridad DEBEN
migrarse a GraphQL y conservar las verificaciones y cobertura originales.
La batería completa DEBE ejecutarse como línea base y después de la migración;
toda conducta nueva DEBE tener pruebas enfocadas.
Las revisiones DEBEN verificar TDD, compatibilidad del comportamiento,
reutilización de la capa de servicios, paridad de seguridad, localización,
tipado estricto, generación reproducible de tipos y que ninguna prueba
existente se haya debilitado para obtener un resultado exitoso. La validación
DEBE incluir los scripts de pruebas y compilación pertinentes y comprobar que
el entorno de prueba habilita `resetear` y `sembrar` exclusivamente en tests.

## Governance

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

**Version**: 2.0.0 | **Ratified**: TODO(RATIFICATION_DATE): fecha original de adopción desconocida | **Last Amended**: 2026-12-17
