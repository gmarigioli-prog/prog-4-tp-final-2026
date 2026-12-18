# Guía de validación: Migración GraphQL

Esta guía valida los contratos y los flujos migrados. Los tests E2E se ejecutan
en host y usan Compose para la base y el servidor en modo de pruebas.

## Prerrequisitos

- Node.js 20 o superior y npm.
- Docker Desktop o Docker Engine con Docker Compose v2.
- Navegadores Playwright instalados en el host mediante
  `npx playwright install chromium` (una vez).
- Variables PostgreSQL disponibles dentro de Docker Compose según el proyecto.

## Validar generación de tipos y TypeScript

```powershell
npm ci
npm run codegen
npm run typecheck
```

Esperado:

- Codegen termina sin errores y regenera los tipos desde SDL de producción y
  de pruebas.
- La normalización de tipos completa sin cambios manuales.
- TypeScript compila con `strict: true`.
- La revisión automática confirma que el código fuente y los tipos generados
  no contienen el tipo `any`.

## Ejecutar pruebas unitarias, resolvers e integración

```powershell
npm test
npm run test:seguridad
```

Esperado:

- Vitest ejecuta los tests existentes y nuevos en serie contra la base
  configurada para tests.
- Supertest verifica `POST /graphql`, sesión, CSRF, errores, seguridad,
  autorización y las dos excepciones HTTP.
- Los casos funcionales y de seguridad conservan las expectativas originales.
- `resetear` y `sembrar` preparan datos deterministas solo con
  `NODE_ENV=test`.

## Ejecutar E2E

En PowerShell, configura un puerto libre para la app de pruebas y lanza:

```powershell
$env:APP_PORT = "8081"
npm run test:e2e
```

Esperado:

- Playwright inicia PostgreSQL y una app Compose con `NODE_ENV=test`.
- El servidor responde en `GET /api/salud` antes de comenzar los escenarios.
- El sitio público completa consulta de catálogo, pedido y reseña.
- El panel verifica login, rol, pedidos, productos y reportes.
- El servidor E2E se detiene al terminar; `docker-compose.yml` permanece
  intacto y las mutaciones de test no se exponen en producción.

## Verificar contrato de rutas retiradas y conservadas

1. Inicia el servicio normal:

   ```powershell
   docker compose up -d --build
   ```

2. Comprueba salud y archivos:

   ```powershell
   curl.exe -i http://localhost:8080/api/salud
   ```

3. Envía una consulta GraphQL a `POST /graphql` con JSON:

   ```json
   {
     "query": "query { productos { id nombre precio } }"
   }
   ```

4. Comprueba que las antiguas rutas REST de negocio y `GET /api/csrf-token`
   ya no ejecutan operaciones y responden no encontrado.
5. Carga una imagen válida por `POST /api/admin/subir-archivo` y recupera la
   URL `/uploads/<nombre-generado>` devuelta por el servicio.
6. Comprueba que las solicitudes de mutación sin CSRF/origen válido se
   rechazan y que la mutación de prueba `resetear` no existe en el esquema de
   producción.

Esperado: GraphQL cubre las funciones migradas; salud, subida y publicación
de imágenes continúan; no existen rutas REST alternativas.

## Ciclo TDD por cada operación

1. Adaptar o añadir la prueba Vitest/Supertest para la operación GraphQL y
   ejecutarla antes del cambio; confirmar el fallo por la conducta no
   implementada.
2. Implementar SDL, resolver delgado y delegación al servicio para pasar la
   prueba.
3. Ejecutar el subconjunto funcional y de seguridad relacionado.
4. Ejecutar `npm run codegen` y `npm run typecheck`.
5. Refactorizar y volver a ejecutar las pruebas pertinentes en verde.
