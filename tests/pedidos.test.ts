import { test, beforeAll as before, describe } from "vitest";
import assert from "node:assert/strict";
import {
  agente,
  prepararBase,
  solicitudGraphql,
  tokenCsrf,
} from "./helpers";

const CONSULTA_PRODUCTOS = `query {
  productos(filtro: { texto: "Espresso Pocillo Colombia" }) {
    id nombre precio
  }
}`;

async function productoColombia() {
  const respuesta = await solicitudGraphql(agente(), CONSULTA_PRODUCTOS);
  return respuesta.body.data.productos[0] as {
    id: string;
    nombre: string;
    precio: number;
  };
}

async function crearPedido(
  mesa: string,
  cliente: string,
  idProducto: string,
  cantidad: number,
) {
  const http = agente();
  const csrf = await tokenCsrf(http);
  return solicitudGraphql(
    http,
    `mutation {
      crearPedido(mesa: "${mesa}", cliente: "${cliente}",
        items: [{ productoId: "${idProducto}", cantidad: ${cantidad} }]) {
        id mesa cliente estado total items { id cantidad producto { id nombre } }
      }
    }`,
    undefined,
    csrf ?? undefined,
  );
}

describe("Pedidos", () => {
  before(async () => {
    await prepararBase();
  });

  test("Mutation.crearPedido calcula el total y devuelve sus items", async () => {
    const colombia = await productoColombia();
    const respuesta = await crearPedido("3", "Ana", colombia.id, 2);
    const pedido = respuesta.body.data.crearPedido;

    assert.equal(respuesta.status, 200);
    assert.equal(pedido.mesa, "3");
    assert.equal(pedido.cliente, "Ana");
    assert.equal(pedido.estado, "abierto");
    assert.equal(Number(pedido.total), Number(colombia.precio) * 2);
    assert.equal(pedido.items.length, 1);
  });

  test("el total conserva el cálculo del servicio por cantidad", async () => {
    const colombia = await productoColombia();
    const respuesta = await crearPedido("1", "Beto", colombia.id, 3);

    assert.equal(respuesta.status, 200);
    assert.equal(
      Number(respuesta.body.data.crearPedido.total),
      Number(colombia.precio) * 3,
    );
  });

  test("Query.pedidos lista los pedidos", async () => {
    const respuesta = await solicitudGraphql(
      agente(),
      "query { pedidos { id mesa cliente estado } }",
    );

    assert.equal(respuesta.status, 200);
    assert.ok(Array.isArray(respuesta.body.data.pedidos));
    assert.ok(respuesta.body.data.pedidos.length >= 2);
  });

  test("Query.pedido devuelve el pedido y sus items", async () => {
    const producto = await productoColombia();
    const creado = await crearPedido("7", "Caro", producto.id, 1);
    const id = creado.body.data.crearPedido.id;
    const respuesta = await solicitudGraphql(
      agente(),
      `query { pedido(id: "${id}") { id cliente total items { cantidad producto { id nombre } } } }`,
    );

    assert.equal(respuesta.status, 200);
    assert.equal(respuesta.body.data.pedido.cliente, "Caro");
    assert.equal(respuesta.body.data.pedido.items.length, 1);
    assert.equal(
      Number(respuesta.body.data.pedido.total),
      Number(producto.precio),
    );
  });

  test("Mutation.cambiarEstadoPedido actualiza el estado", async () => {
    const producto = await productoColombia();
    const creado = await crearPedido("2", "Dani", producto.id, 1);
    const id = creado.body.data.crearPedido.id;
    const csrf = await tokenCsrf(agente());
    const respuesta = await solicitudGraphql(
      agente(),
      `mutation { cambiarEstadoPedido(id: "${id}", estado: "preparando") { id estado } }`,
      undefined,
      csrf ?? undefined,
    );

    assert.equal(respuesta.status, 200);
    assert.equal(respuesta.body.data.cambiarEstadoPedido.estado, "preparando");
  });
});
