# Reglas obligatorias: TP Final GraphQL Cafetería Origen

## Stack

- Node.js y TypeScript en modo `strict`; no se permite `any`.
- Express, PostgreSQL, Apollo Server 4, graphql 16, Zod y DataLoader.
- Vitest para pruebas unitarias y de integración; Playwright para pruebas end-to-end.
- Docker para el entorno de desarrollo y ejecución.

## SDD y estructura de especificaciones

- Seguir Specification-Driven Development (SDD) usando `spec-kit`.
- Cada funcionalidad debe tener su carpeta `specs/NNN-nombre/` con `spec.md`, `plan.md` y `tasks.md`.
- Implementar únicamente el comportamiento acordado en la especificación y el plan.

## TDD y commits

- Aplicar TDD estricto: primero escribir la especificación, luego una prueba que falle y finalmente la implementación que la haga pasar.
- Mantener este orden de commits: `spec:` -> `test:` (rojo) -> `feat:` (verde).
- Está prohibido modificar pruebas para que pasen. Si una prueba contradice el comportamiento esperado, actualizar primero la especificación y después ajustar la prueba.

## Datos y errores

- Todas las consultas SQL deben estar parametrizadas; nunca interpolar valores de usuario en el texto SQL.
- Los errores GraphQL deben exponer un `extensions.code` estable y apropiado.
- No exponer stack traces ni detalles internos en errores enviados al cliente.

## Límites de seguridad GraphQL

- En producción, desactivar introspección y sugerencias de campos.
- Limitar la cantidad de alias por operación.
- Limitar la profundidad de consultas a un máximo de 6.
- Aplicar límites de costo o complejidad a las operaciones GraphQL.
- Limitar el batching a un máximo de 5 operaciones por petición.
- Autorizar el acceso en cada campo que requiera permisos; no depender sólo de la autorización en la raíz.
- Limitar el cuerpo HTTP a un máximo de 100 KB.