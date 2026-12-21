# Modelo de datos: Migración GraphQL

**Fuente de verdad persistente**: `docker/initdb/01-esquema.sql` y
`src/services/`. No se agregan tablas ni se modifica el esquema PostgreSQL.
Los nombres GraphQL serán españoles; las columnas SQL conservan sus nombres
actuales.

## Entidades persistentes

### Producto

- **Identidad**: `id` entero autogenerado; `nombre` es único.
- **Campos**: nombre, tipo (`espresso`, `filtrado`, `pasteleria`), variedad
  opcional, tamaño opcional, gramos opcionales, precio base, precio por gramo,
  descripción y activo.
- **Regla derivada**: el precio público se calcula con el servicio de catálogo;
  no se persiste un campo de precio GraphQL independiente.
- **Ciclo de vida**: alta; edición; baja lógica (`activo = false`). Los listados
  públicos excluyen productos inactivos.
- **Validación/relación**: las entradas administrativas se validan en
  mutaciones; productos filtrados por variedad se resuelven desde catálogo.

### Usuario

- **Identidad**: `id` autogenerado; `username` único.
- **Campos**: `username`, `password` (hash de contraseña), rol (`admin`,
  `barista`, `mozo`, `cliente`), nombre opcional y fecha de creación.
- **Reglas**: ningún resolver devuelve contraseñas; las operaciones
  administrativas exigen rol administrador; `usuarios.service.ts` verifica
  contraseñas con bcrypt y persiste el hash; el login devuelve una
  representación sin secretos.
- **Ciclo de vida**: alta inicial o de administración, actualización de campos,
  cambio de rol restringido y cambio de contraseña.

### Sesión

- **Identidad**: identificador aleatorio `sid` guardado en la cookie existente;
  los datos viven en el almacenamiento en memoria existente.
- **Campos**: `usuario` (id, username, rol, nombre), creación,
  expiración por inactividad, expiración absoluta y token CSRF.
- **Reglas**: se consulta desde cada petición GraphQL; no se incluye
  identificador de sesión ni secreto CSRF en el objeto `Usuario` público.
  Apollo `csrfPrevention` complementa la protección de doble envío:
  `csrfToken` se exige en mutaciones GraphQL protegidas y en la ruta HTTP
  preservada de subida de imágenes. El token de la cookie `csrf`, la cabecera
  `X-CSRF-Token` y, cuando existe, `Sesion.csrfToken` deben coincidir.
  `login` conserva la excepción actual al token doble. Las cookies `sid` y
  `csrf` usan `SameSite=Lax`.
- **Ciclo de vida**: login crea y rota sesión; actividad renueva la expiración
  de inactividad; logout invalida servidor y cookie.

### Pedido

- **Identidad**: `id` autogenerado.
- **Campos**: mesa y cliente, ambos obligatorios para componer un pedido;
  estado, total y fecha de creación.
- **Relación**: uno a muchos con `PedidoItem`; cada item se relaciona con un
  producto existente.
- **Ciclo de vida**: se crea como `abierto`; estados observados incluyen
  `abierto`, `preparando`, `listo` y `entregado`. El resolver preserva los
  estados admitidos por servicios/tests y las reglas de autorización vigentes.
- **Regla de total**: suma del precio calculado del producto multiplicado por
  la cantidad; cálculo y persistencia permanecen en `pedidos.service`.
- **Validación**: mesa obligatoria como texto con valor de 1 a 20; cliente
  obligatorio de 1 a 50 caracteres con letras, espacios, apóstrofe o guion; no
  se acepta que falte alguno ni que se envíe como `null`. Además, 1 a 20 items;
  cantidad entera entre 1 y 50; producto debe existir. Errores de entrada se
  exponen como `BAD_USER_INPUT`. La obligatoriedad se valida al componer el
  pedido y no implica modificar el esquema persistente existente.

### PedidoItem

- **Identidad**: `id` autogenerado.
- **Relaciones**: `pedido_id` referencia `Pedido` con borrado en cascada;
  `producto_id` referencia `Producto`.
- **Campos**: cantidad y precio unitario capturado al crear el pedido.
- **Regla derivada**: subtotal es precio unitario por cantidad; se representa
  en GraphQL como un campo calculado, no como almacenamiento nuevo.

### Reseña (tabla `comentarios`)

- **Identidad**: `id` autogenerado.
- **Campos**: autor, texto, calificación y fecha de creación. Las columnas
  actuales admiten valores nulos; esto no vuelve opcionales los campos
  requeridos por la mutación.
- **Ciclo de vida**: consulta pública; la creación requiere sesión activa y
  conserva el campo `autor` existente; eliminación solo por rol `admin`.
- **Validación de entrada**: Zod exige `autor` de 2 a 40 caracteres, `texto`
  de 3 a 500 caracteres y `calificacion` entera entre 1 y 5. Texto superior
  a 500 se rechaza; no se trunca. Errores de Zod producen `BAD_USER_INPUT`.

### Reportes

- **Identidad**: no son filas persistidas, sino agregaciones calculadas por
  `reportes.service`.
- **Vistas existentes**: facturación y cantidad de pedidos; unidades vendidas
  por tipo; producto más vendido; ticket promedio; ventas por variedad.
- **Reglas**: mantener resultados y filtros actuales; no exponer credenciales,
  secretos ni datos de usuarios en consultas de reporte.

### Diagnóstico

- **Identidad**: consulta derivada de la configuración segura del proceso.
- **Reglas**: conserva solo los campos ya aprobados del endpoint de diagnóstico;
  excluye secretos, contraseñas, stack traces y valores sensibles.

## Extensiones exclusivas del esquema de pruebas

- **`resetear`**: reinicia los datos de prueba para una base determinista antes
  de un escenario.
- **`sembrar`**: carga productos, usuarios y registros de prueba conocidos.
- Solo se registran en el SDL/resolvers de prueba cuando `NODE_ENV=test`.
  Producción carga exclusivamente el SDL de producción y rechaza ambas
  operaciones.
- Codegen escribe tipos de producción y tipos de prueba en módulos generados
  separados, para que el servidor de producción no dependa de la extensión
  exclusiva de test.
- La preparación y limpieza usan servicios/funciones existentes, no crean un
  segundo modelo persistente.

## Relaciones

### Tipos de aplicación para pedidos

- `Pedido` representa la fila persistida y no tiene un campo `items`.
- `PedidoConItems` extiende `Pedido` y agrega `items: PedidoItem[]` para las
  respuestas que incluyen el detalle del pedido.
- `ItemPedido` es la entrada del servicio de creación: `productoId` y
  `cantidad`. No es la entidad persistida `PedidoItem`, que incluye
  `pedido_id`, `producto_id`, `precio_unitario` y los datos del item guardado.

```text
Usuario ──< Sesión (en memoria; sesión contiene identidad de Usuario)
Pedido ──< PedidoItem >── Producto
Reportes ── derivan de Pedido, PedidoItem y Producto
Reseña (comentarios) ── entidad independiente
```
