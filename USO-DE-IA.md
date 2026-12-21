# Uso de IA en el desarrollo

## Flujo de trabajo SDD-TDD

El equipo usa agentes de código como apoyo para analizar, diseñar, implementar y revisar cambios. La especificación y las decisiones del equipo son la fuente de verdad: el agente no debe implementar comportamientos que no estén acordados.

1. **Especificar:** con Spec-Kit, crear o actualizar `specs/NNN-nombre/spec.md` con alcance, requisitos y criterios de aceptación.
2. **Aclarar y planificar:** resolver ambigüedades y documentar arquitectura, contratos y riesgos en `plan.md`.
3. **Desglosar:** definir tareas pequeñas y ordenadas en `tasks.md`, vinculadas con los requisitos.
4. **Aplicar TDD:** escribir una prueba que falle para el comportamiento especificado, confirmar el rojo y luego implementar el cambio mínimo hasta obtener verde. No cambiar una prueba solo para hacerla pasar; si contradice el comportamiento acordado, actualizar primero la especificación.
5. **Revisar y verificar:** revisar personalmente el diff y los riesgos; ejecutar las pruebas y verificaciones relevantes. Confirmar que no se hayan incorporado cambios fuera del alcance.
6. **Registrar:** mantener el orden de commits `spec:` -> `test:` (rojo) -> `feat:` (verde), y completar las entradas de desvíos de esta página cuando corresponda.

## Registro de errores y desvíos

Completar una entrada por cada error o desvío detectado durante el desarrollo. Las siguientes filas son plantillas: no representan incidentes ya ocurridos.

| Registro | Estado | Contexto |
| --- | --- | --- |
| 1 | Pendiente de completar | Plantilla 1 |
| 2 | Pendiente de completar | Plantilla 2 |
| 3 | Pendiente de completar | Plantilla 3 |
| 4 | Pendiente de completar | Plantilla 4 |
| 5 | Pendiente de completar | Plantilla 5 |

### Registro 1

- **Contexto:** [funcionalidad, tarea o etapa]
- **Qué ocurrió:** [error o desvío observado]
- **Cómo se detectó:** [prueba, revisión, ejecución o feedback]
- **Cómo se corrigió:** [cambio aplicado y verificación]

### Registro 2

- **Contexto:** [funcionalidad, tarea o etapa]
- **Qué ocurrió:** [error o desvío observado]
- **Cómo se detectó:** [prueba, revisión, ejecución o feedback]
- **Cómo se corrigió:** [cambio aplicado y verificación]

### Registro 3

- **Contexto:** [funcionalidad, tarea o etapa]
- **Qué ocurrió:** [error o desvío observado]
- **Cómo se detectó:** [prueba, revisión, ejecución o feedback]
- **Cómo se corrigió:** [cambio aplicado y verificación]

### Registro 4

- **Contexto:** [funcionalidad, tarea o etapa]
- **Qué ocurrió:** [error o desvío observado]
- **Cómo se detectó:** [prueba, revisión, ejecución o feedback]
- **Cómo se corrigió:** [cambio aplicado y verificación]

### Registro 5

- **Contexto:** [funcionalidad, tarea o etapa]
- **Qué ocurrió:** [error o desvío observado]
- **Cómo se detectó:** [prueba, revisión, ejecución o feedback]
- **Cómo se corrigió:** [cambio aplicado y verificación]

## Logs de sesiones

Enlazar aquí los tres logs guardados en `docs/sesiones/`. Las rutas son marcadores para completar cuando los archivos de sesión estén disponibles; esos logs no se crean desde este documento.

- [Log de sesión 1](docs/sesiones/sesion-01.md) — pendiente de enlazar al archivo definitivo.
- [Log de sesión 2](docs/sesiones/sesion-02.md) — pendiente de enlazar al archivo definitivo.
- [Log de sesión 3](docs/sesiones/sesion-03.md) — pendiente de enlazar al archivo definitivo.