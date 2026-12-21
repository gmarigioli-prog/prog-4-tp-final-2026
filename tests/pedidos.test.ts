import { test, beforeAll as before, describe } from "vitest";
import assert from "node:assert/strict";
import {
  agente,
  prepararBase,
  solicitudGraphql,
  tokenCsrf,
} from "./helpers";
import * as db from "../src/db";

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
        id mesa cliente estado total
      }
    }`,
    undefined,
    csrf ?? undefined,
  );
}

async function iniciarSesionBarista() {
  const http = agente();
  const respuesta = await solicitudGraphql(
    http,
    'mutation { login(username: "barista", password: "cafe123") { id rol } }',
  );
  assert.equal(respuesta.body.data.login.rol, "barista");
  return http;
}

describe("Pedidos", () => {
  before(async () => {
    await prepararBase();
  });

  test("Mutation.crearPedido calcula el total del pedido", async () => {
    const colombia = await productoColombia();
    const respuesta = await crearPedido("3", "Ana", colombia.id, 2);
    const pedido = respuesta.body.data.crearPedido;

    assert.equal(respuesta.status, 200);
    assert.equal(pedido.mesa, "3");
    assert.equal(pedido.cliente, "Ana");
    assert.equal(pedido.estado, "PENDIENTE");
    assert.equal(Number(pedido.total), Number(colombia.precio) * 2);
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
    const http = await iniciarSesionBarista();
    const respuesta = await solicitudGraphql(
      http,
      "query { pedidos { id mesa estado creadoEn items { cantidad producto { id nombre } } } }",
      undefined,
      (await tokenCsrf(http)) ?? undefined,
    );

    assert.equal(respuesta.status, 200);
    assert.ok(Array.isArray(respuesta.body.data.pedidos));
    assert.ok(respuesta.body.data.pedidos.length >= 2);
    assert.ok(
      respuesta.body.data.pedidos.every(
        (pedido: { creadoEn: string; items: unknown[] }) =>
          typeof pedido.creadoEn === "string" && Array.isArray(pedido.items),
      ),
    );
  });

  test("Query.pedido mantiene seguimiento público y protege sus items", async () => {
    const producto = await productoColombia();
    const creado = await crearPedido("7", "Caro", producto.id, 1);
    const id = creado.body.data.crearPedido.id;
    const seguimiento = await solicitudGraphql(
      agente(),
      `query { pedido(id: "${id}") { id estado creadoEn total } }`,
    );

    assert.equal(seguimiento.status, 200);
    assert.equal(seguimiento.body.data.pedido.estado, "PENDIENTE");
    assert.equal("cliente" in seguimiento.body.data.pedido, false);
    assert.equal("mesa" in seguimiento.body.data.pedido, false);
    assert.equal(
      Number(seguimiento.body.data.pedido.total),
      Number(producto.precio),
    );

    const staff = await iniciarSesionBarista();
    const detalle = await solicitudGraphql(
      staff,
      `query { pedido(id: "${id}") { items { cantidad producto { id nombre } } } }`,
    );
    assert.equal(detalle.body.errors, undefined);
    assert.equal(detalle.body.data.pedido.items.length, 1);
  });

  test("Mutation.cambiarEstadoPedido actualiza el estado", async () => {
    const producto = await productoColombia();
    const creado = await crearPedido("2", "Dani", producto.id, 1);
    const id = creado.body.data.crearPedido.id;
    const http = await iniciarSesionBarista();
    const csrf = await tokenCsrf(http);
    const respuesta = await solicitudGraphql(
      http,
      `mutation { cambiarEstadoPedido(id: "${id}", estado: "EN_PREPARACION") { id estado } }`,
      undefined,
      csrf ?? undefined,
    );

    assert.equal(respuesta.status, 200);
    assert.equal(respuesta.body.data.cambiarEstadoPedido.estado, "EN_PREPARACION");
    const seguimiento = await solicitudGraphql(
      agente(),
      `query { pedido(id: "${id}") { estado } }`,
    );
    assert.equal(seguimiento.body.data.pedido.estado, "EN_PREPARACION");
  });

  test("Mutation.cambiarEstadoPedido admite la secuencia completa y cancelar solo desde pendiente", async () => {
    const producto = await productoColombia();
    const creado = await crearPedido("4", "Elena", producto.id, 1);
    const id = creado.body.data.crearPedido.id as string;
    const http = await iniciarSesionBarista();
    let csrf = (await tokenCsrf(http)) ?? undefined;

    for (const estado of ["EN_PREPARACION", "LISTO", "ENTREGADO"]) {
      const respuesta = await solicitudGraphql(
        http,
        `mutation { cambiarEstadoPedido(id: "${id}", estado: "${estado}") { estado } }`,
        undefined,
        csrf,
      );
      assert.equal(respuesta.body.data.cambiarEstadoPedido.estado, estado);
      csrf = (await tokenCsrf(http)) ?? undefined;
    }

    const pendiente = await crearPedido("5", "Fede", producto.id, 1);
    const idPendiente = pendiente.body.data.crearPedido.id as string;
    const cancelado = await solicitudGraphql(
      http,
      `mutation { cambiarEstadoPedido(id: "${idPendiente}", estado: "CANCELADO") { estado } }`,
      undefined,
      csrf,
    );
    assert.equal(cancelado.body.data.cambiarEstadoPedido.estado, "CANCELADO");
  });

  test("inicializarBase migra estados históricos de forma idempotente", async () => {
    const estados = ["abierto", "preparando", "listo", "entregado"];
    const ids: number[] = [];
    try {
      for (const [indice, estado] of estados.entries()) {
        const { rows } = await db.query<{ id: number }>(
          `INSERT INTO pedidos (mesa, cliente, estado, total, creado_en)
           VALUES ($1, $2, $3, 100, now() + ($4 * interval '1 second'))
           RETURNING id`,
          ["cola-migracion", `cola-migracion-${indice}`, estado, indice],
        );
        ids.push(rows[0].id);
      }

      await prepararBase();
      await prepararBase();
      const { rows } = await db.query<{ id: number; estado: string }>(
        "SELECT id, estado FROM pedidos WHERE id = ANY($1::int[]) ORDER BY id",
        [ids],
      );
      assert.deepEqual(
        rows.map((fila) => fila.estado),
        ["PENDIENTE", "EN_PREPARACION", "LISTO", "ENTREGADO"],
      );
    } finally {
      await db.query("DELETE FROM pedidos WHERE id = ANY($1::int[])", [ids]);
    }
  });

  test("inicializarBase revierte la migración si encuentra un estado desconocido", async () => {
    const { rows: legado } = await db.query<{ id: number }>(
      `INSERT INTO pedidos (mesa, cliente, estado, total)
       VALUES ('cola-migracion', 'cola-rollback-legado', 'abierto', 100)
       RETURNING id`,
    );
    const { rows: desconocido } = await db.query<{ id: number }>(
      `INSERT INTO pedidos (mesa, cliente, estado, total)
       VALUES ('cola-migracion', 'cola-rollback-desconocido', 'estado_desconocido', 100)
       RETURNING id`,
    );
    const ids = [legado[0].id, desconocido[0].id];

    try {
      await assert.rejects(prepararBase(), /estado|pedido/i);
      const { rows } = await db.query<{ id: number; estado: string }>(
        "SELECT id, estado FROM pedidos WHERE id = ANY($1::int[]) ORDER BY id",
        [ids],
      );
      assert.deepEqual(
        rows.map((fila) => fila.estado),
        ["abierto", "estado_desconocido"],
      );
    } finally {
      await db.query("DELETE FROM pedidos WHERE id = ANY($1::int[])", [ids]);
    }
  });
});
