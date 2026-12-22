# Cafetería Origen

Aplicación web para una cafetería de especialidad, con sitio público, panel de
personal y API GraphQL. El servidor usa Node.js, TypeScript, Express, Apollo
Server, PostgreSQL y DataLoader. Docker Compose levanta la aplicación y la base
de datos.

## Requisitos

- Docker Desktop o Docker Engine con Docker Compose v2.
- Para ejecutar Playwright desde el host: Node.js 20 o superior y npm.

## Levantar el proyecto

Compose requiere valores locales para `POSTGRES_PASSWORD`, `DB_PASSWORD` y
`SESSION_SECRET`. Créelos en un archivo `.env` local, ignorado por Git; no uses
las credenciales de ejemplo en un despliegue público.

```dotenv
POSTGRES_PASSWORD=<contraseña-local-de-postgres>
DB_PASSWORD=<contraseña-local-de-la-app>
SESSION_SECRET=<secreto-aleatorio-largo>
```

Inicia los servicios desde la raíz del repositorio:

```sh
docker compose up -d --build
docker compose ps
```

| Servicio | URL |
|---|---|
| Sitio público | <http://localhost:8080/> |
| Panel | <http://localhost:8080/admin.html> |
| GraphQL | <http://localhost:8080/graphql> (`POST`) |
| Estado de salud | <http://localhost:8080/api/salud> |

Si el puerto `8080` está ocupado, define otro antes de iniciar Compose:

```powershell
$env:APP_PORT = "8090"
docker compose up -d --build
```

Comandos útiles:

```sh
docker compose logs -f app
docker compose restart app
docker compose down
```

`docker compose down -v` también elimina el volumen de PostgreSQL y todos sus
datos. Úsalo solo cuando quieras borrar la base local.

## Pruebas y verificaciones

Las suites de integración usan PostgreSQL y pueden insertar o modificar datos.
Ejecuta estas pruebas únicamente contra una base local desechable, no contra
datos que quieras conservar. Los tests Vitest comparten base y se ejecutan en
serie (`maxWorkers: 1`).

### Unitarias y de resolvers

```sh
docker compose exec -e NODE_ENV=test app npm test -- tests/resolutores
```

### Integración HTTP/GraphQL

```sh
docker compose exec -e NODE_ENV=test app npm test -- tests/integracion
```

La suite de integración incluye transporte, autorización, CSRF, esquema y
consultas a PostgreSQL.

### Flujos funcionales

```sh
docker compose exec -e NODE_ENV=test app npm test -- tests/productos.test.ts tests/pedidos.test.ts tests/auth.test.ts tests/reportes.test.ts
```

### Seguridad

```sh
# Suite existente de seguridad y autenticación
docker compose exec -e NODE_ENV=test app npm run test:seguridad

# Controles GraphQL de transporte y consultas
docker compose exec -e NODE_ENV=test app npm test -- tests/integracion/seguridad-graphql.test.ts

# Revisión estática de controles
docker compose exec app npm run check:security
```

### Configuración y documentación

```sh
docker compose exec app npm run test:configuracion
```

### Suite completa

```sh
docker compose exec -e NODE_ENV=test app npm test
```

### Tipos y SDL

```sh
docker compose exec app npm run codegen
docker compose exec app npm run typecheck
```

`codegen` genera los tipos de resolvers a partir del SDL de producción y la
extensión de pruebas.

### End-to-end con Playwright

Playwright se ejecuta en el host; la configuración inicia una instancia Docker
con `NODE_ENV=test`. Instala dependencias y Chromium una vez:

```sh
npm ci
npx playwright install chromium
```

Después ejecuta:

```powershell
$env:APP_PORT = "8081"
npm.cmd run test:e2e
```

El puerto debe estar libre. Playwright espera que responda `/api/salud` antes
de abrir el navegador.

## API GraphQL de producción

El endpoint de negocio es `POST /graphql`, con un cuerpo JSON como
`{"query":"{ variedades }"}`. El SDL siguiente es el esquema completo de
producción en [`src/graphql/schema.graphql`](src/graphql/schema.graphql).
Los campos `resetear` y `sembrar` solo se agregan en modo de pruebas.

### Esquema SDL

```graphql
type Query {
  productos(filtro: FiltroProductos, limite: Int): [Producto!]!
  producto(id: ID!): Producto
  variedades: [String!]!
  pedidos(estado: String, mesa: String, limite: Int): [Pedido!]!
  pedido(id: ID!): PedidoSeguimiento
  resenas(limite: Int): [Resena!]!
  yo: Usuario!
}

type Mutation {
  login(username: String, password: String): Usuario!
  logout: String!
  crearPedido(
    mesa: String
    cliente: String
    items: [ItemPedidoInput!]
  ): PedidoConItems!
  cambiarEstadoPedido(id: ID!, estado: String!): Pedido!
  crearResena(
    autor: String
    texto: String
    calificacion: Int
  ): Resena!
}

input FiltroProductos {
  tipo: String
  variedad: String
  texto: String
}

input ItemPedidoInput {
  productoId: ID
  cantidad: Int
}

type Producto {
  id: ID!
  nombre: String!
  tipo: String!
  variedad: String
  tamano: String
  gramos: Int
  precio: Float!
  precioBase: Float!
  precioPorGramo: Float!
  descripcion: String!
  activo: Boolean!
}

type Pedido {
  id: ID!
  mesa: String
  cliente: String
  estado: String!
  total: Float!
  creadoEn: String!
  items: [PedidoItem!]!
}

type PedidoConItems {
  id: ID!
  mesa: String
  cliente: String
  estado: String!
  total: Float!
  creadoEn: String!
  items: [PedidoItem!]!
}

type PedidoSeguimiento {
  id: ID!
  estado: String!
  total: Float!
  creadoEn: String!
  items: [PedidoItem!]!
}

type PedidoItem {
  id: ID!
  cantidad: Int!
  precioUnitario: Float!
  subtotal: Float!
  producto: Producto!
}

type Resena {
  id: ID!
  autor: String
  texto: String
  calificacion: Int
  creadoEn: String!
}

type Usuario {
  id: ID!
  username: String!
  rol: String!
  nombre: String
}
```

### Consultas: ejemplo de cada campo

Cada bloque muestra una operación independiente que se puede enviar en
`query`. `pedidos` y `yo` requieren autenticación; los campos básicos de
`pedido` son públicos, pero sus `items` requieren rol de personal.

```graphql
# Query.productos
query {
  productos(filtro: { texto: "colombia" }, limite: 10) {
    id nombre tipo variedad precio
  }
}
```

```graphql
# Query.producto
query {
  producto(id: "1") {
    id nombre tipo variedad tamano precio descripcion
  }
}
```

```graphql
# Query.variedades
query {
  variedades
}
```

```graphql
# Query.pedidos — sesión de personal requerida
query {
  pedidos(estado: "PENDIENTE", mesa: "3", limite: 20) {
    id mesa estado total creadoEn
    items { cantidad subtotal producto { nombre } }
  }
}
```

```graphql
# Query.pedido — seguimiento básico público
query {
  pedido(id: "42") {
    id estado total creadoEn
  }
}
```

```graphql
# Query.resenas
query {
  resenas(limite: 20) {
    id autor texto calificacion creadoEn
  }
}
```

```graphql
# Query.yo — sesión requerida
query {
  yo { id username rol nombre }
}
```

### Mutaciones: ejemplo de cada campo

`login` no requiere token CSRF doble. Para las demás mutaciones protegidas,
obtén primero la cookie `csrf` al visitar `/` y envía el mismo valor en la
cookie y en `X-CSRF-Token`. Las consultas y mutaciones con sesión deben
conservar también la cookie `sid`. `cambiarEstadoPedido` requiere rol de
personal; `crearResena` requiere sesión.

```graphql
# Mutation.login
mutation {
  login(username: "barista", password: "<contraseña>") {
    id username rol nombre
  }
}
```

```graphql
# Mutation.logout
mutation {
  logout
}
```

```graphql
# Mutation.crearPedido
mutation {
  crearPedido(
    mesa: "3"
    cliente: "Ana"
    items: [{ productoId: "1", cantidad: 2 }]
  ) {
    id mesa cliente estado total creadoEn
  }
}
```

```graphql
# Mutation.cambiarEstadoPedido — sesión de personal requerida
mutation {
  cambiarEstadoPedido(id: "42", estado: "EN_PREPARACION") {
    id estado creadoEn
  }
}
```

```graphql
# Mutation.crearResena — sesión requerida
mutation {
  crearResena(
    autor: "Ana"
    texto: "Muy buen café"
    calificacion: 5
  ) {
    id autor texto calificacion creadoEn
  }
}
```

Las listas `productos`, `pedidos` y `resenas` admiten `limite` de 1 a 100
(predeterminado 50). Los errores de validación devuelven un código estable en
`errors[].extensions.code`. Se deshabilitó el batching HTTP.

### Enviar una operación HTTP

Ejemplo PowerShell para una consulta pública:

```powershell
$body = @{ query = "{ variedades }" } | ConvertTo-Json
Invoke-RestMethod -Method Post `
  -Uri "http://localhost:8080/graphql" `
  -ContentType "application/json" `
  -Body $body
```

## Rutas HTTP fuera del schema GraphQL

- `GET /api/salud`: estado del servicio.
- `POST /api/admin/subir-archivo`: carga administrativa de imágenes.
- `/uploads/`: archivos servidos por la aplicación.

La migración del panel todavía es parcial: aunque la pantalla de pedidos usa
GraphQL, también siguen montadas rutas REST de negocio y algunas secciones las
consultan. Consulta el estado, balance y medición de red en
[`REST-VS-GRAPHQL.md`](REST-VS-GRAPHQL.md).

## Estructura del proyecto

```text
src/
  app.ts                 Express, middleware y rutas HTTP preservadas
  graphql/
    schema.graphql       SDL de producción
    esquema-pruebas.graphql
    seguridad.ts         Límites y protección de operaciones GraphQL
    resolvers/           Resolución de campos y autorización
  services/              Lógica de negocio y consultas PostgreSQL
  public/                Sitio público y panel
tests/
  resolutores/           Pruebas unitarias de resolvers
  integracion/           Pruebas HTTP, GraphQL y PostgreSQL
e2e/                     Escenarios Playwright
specs/                   Especificaciones, diseño y tareas SDD
```

Más información: [`SEGURIDAD-GRAPHQL.md`](SEGURIDAD-GRAPHQL.md),
[`VULNERABILIDADES.md`](VULNERABILIDADES.md) y
[`GUIA-PRACTICA.md`](GUIA-PRACTICA.md).
