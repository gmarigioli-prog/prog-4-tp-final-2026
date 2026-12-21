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
- Supertest verifica `POST /graphql`, cookies `sid` y `csrf` con
  `SameSite=Lax`, `csrfPrevention` de Apollo, token doble para mutaciones
  excepto `login`, límite de cuerpo de 100 KB, rechazo de batching, errores,
  autorización y las dos excepciones HTTP.
- Las listas GraphQL de productos, pedidos y reseñas aplican un límite
  predeterminado de 50 y máximo de 100; los campos de ítems/producto de pedidos
  requieren rol de personal, mientras el seguimiento básico sigue público.
- Las pruebas unitarias de mutación verifican esquemas Zod y `BAD_USER_INPUT`;
  reseñas requieren sesión, texto de 3–500 caracteres y puntuación entera de
  1–5; pedidos rechazan mesa o cliente ausentes o `null`.
- Una prueba de integración cuenta consultas SQL al cargar pedidos con sus
  items y detecta consultas N+1.
- Las mutaciones GraphQL protegidas rechazan token ausente o no coincidente y
  aceptan cookie y cabecera coincidentes; `login` conserva la excepción
  existente. La subida HTTP preservada también exige el token doble.
- Las pruebas de login mantienen los mensajes genéricos, HTTP 401 ante
  credenciales inválidas, ausencia de sesión ante inyección SQL y bloqueo de
  fuerza bruta según los estados HTTP ya aceptados por la suite.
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
- Un visitante inicia sesión desde el sitio público para publicar una reseña;
  sin sesión, la mutación devuelve `UNAUTHENTICATED`.
- La creación del pedido incluye mesa y cliente; si falta cualquiera de los dos
  valores, el servidor devuelve `BAD_USER_INPUT` y no crea el pedido.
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
6. Comprueba que GraphQL rechaza solicitudes que no cumplen
   `csrfPrevention` y mutaciones protegidas sin token doble válido, que las
   cookies `sid` y `csrf` usan `SameSite=Lax`, que no acepta cuerpos superiores
   a 1 MB ni batching, y que la subida conserva su token CSRF doble. La
   mutación de prueba `resetear` no existe en el esquema de producción.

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
