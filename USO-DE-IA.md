
### Entrada 1 — Implementación y verificación de US2 (T031–T037: autenticación GraphQL)
* **Qué se le pidió al agente:** Ejecutar únicamente las tareas `T031` a `T037` de `specs/002-migracion-graphql/tasks.md` siguiendo SDD-TDD: ajustar pruebas de `login`/`logout`/`yo`, validar sesión expirada y permisos de roles, regenerar tipos con Codegen y verificar sin tocar `src/middleware/sesion.ts`.
* **Qué devolvió:** Actualizó `tests/auth.test.ts`, `tests/resolutores/usuario.test.ts` y `e2e/panel-administracion.spec.ts`, corrió `npm run codegen` y `npm run typecheck`, y marcó `T031`–`T037` en `tasks.md`.
* **Qué estaba mal / falló en el camino:**
  1. En `tests/resolutores/usuario.test.ts`, el agente construyó el `contexto` antes de insertar la sesión en memoria, provocando un fallo artificial en el test de rol no administrativo.
  2. El test E2E de Playwright falló inicialmente porque reutilizaba un servidor viejo en el puerto `8080` que respondía `404` en `/graphql`.
* **Cómo se detectó:** Al ejecutar las suites aisladas de Vitest (`tests/resolutores/usuario.test.ts`) y Playwright (`e2e/panel-administracion.spec.ts`).
* **Cómo se corrigió:** Se ajustó el orden del fixture en `usuario.test.ts` (insertando la sesión antes de crear el contexto) y se corrió Playwright aislado en el puerto `8081` (`APP_PORT=8081`). Verificación final: `npm run codegen` OK, `npm run typecheck` OK, **20/20** tests de autenticación en verde y **2/2** E2E del panel en verde.

### Entrada 2 — Correcciones del análisis previo a la cola de pedidos GraphQL
* **Qué se le pidió al agente:** Analizar `spec.md`, `plan.md` y `tasks.md` de `specs/003-cola-pedidos-barra/` antes de implementar, buscando inconsistencias y brechas de cobertura.
* **Qué detectó el análisis:**
  1. No estaba suficientemente definido cómo debía responder `pedidos(estado)` al filtrar estados terminales, lo que podía contradecir el concepto de cola activa.
  2. Las tareas no exigían explícitamente verificar la protección CSRF ni el rechazo de mutaciones por GET.
  3. La cobertura de concurrencia no demostraba con claridad el comportamiento de dos cambios simultáneos contra la base de datos.
* **Cómo se corrigió antes de implementar:** Se aclaró en la especificación, el contrato GraphQL y la guía que la cola solo incluye estados activos y que filtrar por `ENTREGADO`, `CANCELADO` o un estado desconocido devuelve `BAD_USER_INPUT`. Se ampliaron las tareas y escenarios de validación para incluir CSRF ausente/inválido, rechazo de mutaciones por GET y una prueba de integración de cambios concurrentes.

### Entrada 3 — Desajuste en columnas de la tabla de pedidos
* **Qué se le pidió al agente:** Migrar la visualización de la cola del panel para mostrar también los ítems de cada pedido.
* **Qué estaba mal:** Al insertar la nueva columna «Contenido», la primera versión dejó desactualizados el índice de alineación numérica y el `colSpan` de la fila vacía. Esto podía alinear mal el encabezado de total y dejar una celda vacía que no cubriera toda la tabla.
* **Cómo se detectó y corrigió:** Al revisar el cambio de `tablaPedidos` en `src/public/js/admin.js`, se actualizó el índice de «Total» y el `colSpan` para las variantes con y sin acciones. La sintaxis JavaScript y `git diff --check` pasaron después de la corrección.

### Entrada 4 — Etiquetas poco claras para transiciones de estado
* **Qué se le pidió al agente:** Mostrar en el panel las transiciones GraphQL permitidas para cada estado de pedido.
* **Qué estaba mal:** La primera versión de las opciones del selector mostraba los valores internos (`EN_PREPARACION`, `CANCELADO`, etc.) directamente a quien usa el panel, en lugar de etiquetas legibles en español.
* **Cómo se detectó y corrigió:** En la revisión del cliente, las opciones se vincularon al mismo mapeo de etiquetas que usa la insignia de estado, conservando los valores canónicos como `value` enviados a GraphQL. Se verificó la sintaxis del archivo; el E2E que valida la interacción quedó pendiente por falta de configuración del entorno Docker.

### Entrada 5 — Aserciones incompletas en la prueba E2E de pedidos
* **Qué se le pidió al agente:** Añadir cobertura E2E para crear un pedido de prueba y cambiar su estado desde el panel.
* **Qué estaba mal:** La primera versión asumía que las respuestas GraphQL siempre contenían `data` y no comprobaba `errors` en la creación del pedido ni en la mutación. Un error GraphQL podía terminar en una excepción indirecta o pasar inadvertido como resultado exitoso.
* **Cómo se detectó y corrigió:** Al revisar el test, se añadieron guardas explícitas para errores o datos ausentes en las respuestas de catálogo y creación, y una aserción de ausencia de `errors` después de cambiar el estado. `typecheck` pasó; la ejecución de Playwright sigue bloqueada porque Compose requiere configurar `DB_PASSWORD`.