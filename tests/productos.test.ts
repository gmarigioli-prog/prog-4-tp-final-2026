import { test, beforeAll as before, describe } from "vitest";
import assert from "node:assert/strict";
import { agente, prepararBase, solicitudGraphql } from "./helpers";
import type { ProductoConPrecio } from "../src/tipos";

const CONSULTA_PRODUCTOS = `query Productos($filtro: FiltroProductos) {
  productos(filtro: $filtro) {
    id nombre tipo variedad tamano gramos precio
  }
}`;

async function consultarProductos(filtro?: Record<string, unknown>) {
  return solicitudGraphql(
    agente(),
    CONSULTA_PRODUCTOS,
    filtro ? { filtro } : undefined,
  );
}

describe("Catálogo de productos", () => {
  before(async () => {
    await prepararBase();
  });

  test("Query.productos devuelve el catálogo completo", async () => {
    const res = await consultarProductos();
    const productos = res.body.data.productos as ProductoConPrecio[];
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(productos));
    assert.equal(productos.length, 20, "el catálogo tiene 20 productos");
  });

  test("el catálogo incluye café de los tres orígenes y pastelería", async () => {
    const res = await consultarProductos();
    const nombres = (res.body.data.productos as ProductoConPrecio[]).map((p) => p.nombre);

    assert.ok(nombres.includes("Espresso Pocillo Colombia"));
    assert.ok(nombres.includes("Filtrado Taza grande Etiopía"));
    assert.ok(nombres.includes("Muffin de chocolate"));
    assert.ok(nombres.includes("Porción de torta selva negra"));
  });

  test("Query.productos filtra por tipo espresso", async () => {
    const res = await consultarProductos({ tipo: "espresso" });
    const productos = res.body.data.productos as ProductoConPrecio[];
    assert.equal(res.status, 200);
    assert.equal(productos.length, 9);
    assert.ok(productos.every((p) => p.tipo === "espresso"));
  });

  test("Query.productos filtra por tipo pastelería", async () => {
    const res = await consultarProductos({ tipo: "pasteleria" });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.productos.length, 2);
  });

  test("Query.productos filtra por variedad Colombia", async () => {
    const res = await consultarProductos({ variedad: "Colombia" });
    const productos = res.body.data.productos as ProductoConPrecio[];
    assert.equal(res.status, 200);
    assert.equal(productos.length, 6, "3 tamaños de espresso + 3 de filtrado");
    assert.ok(productos.every((p) => p.variedad === "Colombia"));
  });

  test("el precio final se calcula como costo del café + precio base", async () => {
    const res = await consultarProductos();
    const producto = (res.body.data.productos as ProductoConPrecio[]).find(
      (p) => p.nombre === "Espresso Pocillo Brasil",
    );

    assert.equal(Number(producto?.precio), 5020);
  });

  test("los precios acordados se respetan en todo el catálogo", async () => {
    const res = await consultarProductos();
    const porNombre: Record<string, number> = {};
    (res.body.data.productos as ProductoConPrecio[]).forEach((p) => {
      porNombre[p.nombre] = Number(p.precio);
    });

    assert.equal(porNombre["Espresso Pocillo Brasil"], 5020);
    assert.equal(porNombre["Espresso Taza grande Etiopía"], 11140);
    assert.equal(porNombre["Filtrado Pocillo Brasil"], 4040);
    assert.equal(porNombre["Filtrado Taza grande Etiopía"], 9200);
    assert.equal(porNombre["Muffin de chocolate"], 2500);
    assert.equal(porNombre["Porción de torta selva negra"], 4200);
  });

  test("Query.producto devuelve un producto por ID", async () => {
    const brasil = (await consultarProductos()).body.data.productos.find(
      (p: ProductoConPrecio) => p.nombre === "Espresso Pocillo Brasil",
    );
    const res = await solicitudGraphql(
      agente(),
      `query Producto { producto(id: "${brasil.id}") { id tipo nombre } }`,
    );

    assert.equal(res.status, 200);
    assert.equal(String(res.body.data.producto.id), String(brasil.id));
    assert.equal(res.body.data.producto.tipo, "espresso");
  });

  test("Query.producto inexistente devuelve null", async () => {
    const res = await solicitudGraphql(
      agente(),
      'query Producto { producto(id: "99999") { id nombre } }',
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.data.producto, null);
  });
});
