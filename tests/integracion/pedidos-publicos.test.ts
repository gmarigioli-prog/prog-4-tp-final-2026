import { beforeAll, describe, expect, test } from "vitest";
import {
  agente,
  prepararBase,
  solicitudGraphql,
  tokenCsrf,
} from "../helpers";
import * as db from "../../src/db";

async function cantidadPedidos(): Promise<number> {
  const { rows } = await db.query<{ cantidad: number }>(
    "SELECT COUNT(*)::int AS cantidad FROM pedidos",
  );
  return rows[0].cantidad;
}

describe("Validación GraphQL de pedidos públicos", () => {
  beforeAll(async () => {
    await prepararBase();
  });

  test.each([
    ["mesa ausente", "mutation { crearPedido(cliente: \"Ana\", items: [{ productoId: \"1\", cantidad: 1 }]) { id } }"],
    ["mesa null", "mutation { crearPedido(mesa: null, cliente: \"Ana\", items: [{ productoId: \"1\", cantidad: 1 }]) { id } }"],
    ["cliente ausente", "mutation { crearPedido(mesa: \"3\", items: [{ productoId: \"1\", cantidad: 1 }]) { id } }"],
    ["cliente null", "mutation { crearPedido(mesa: \"3\", cliente: null, items: [{ productoId: \"1\", cantidad: 1 }]) { id } }"],
  ])("rechaza %s y no crea el pedido", async (_caso, mutation) => {
    const antes = await cantidadPedidos();
    const http = agente();
    const csrf = await tokenCsrf(http);
    const respuesta = await solicitudGraphql(
      http,
      mutation,
      undefined,
      csrf ?? undefined,
    );
    const despues = await cantidadPedidos();

    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    expect(despues).toBe(antes);
  });

  test("el seguimiento público devuelve estado e ítems sin datos privados", async () => {
    const producto = await solicitudGraphql(
      agente(),
      'query { productos(filtro: { texto: "Espresso Pocillo Colombia" }) { id } }',
    );
    const idProducto = producto.body.data.productos[0].id as string;
    const http = agente();
    const csrf = await tokenCsrf(http);
    const creado = await solicitudGraphql(
      http,
      `mutation {
        crearPedido(mesa: "8", cliente: "Seguimiento publico",
          items: [{ productoId: "${idProducto}", cantidad: 1 }]) { id }
      }`,
      undefined,
      csrf ?? undefined,
    );
    const idPedido = creado.body.data.crearPedido.id as string;
    const respuesta = await solicitudGraphql(
      agente(),
      `query {
        pedido(id: "${idPedido}") {
          id estado total creadoEn items { cantidad producto { id nombre } }
        }
      }`,
    );

    expect(respuesta.body.errors).toBeUndefined();
    expect(respuesta.body.data.pedido.estado).toBe("PENDIENTE");
    expect(respuesta.body.data.pedido.items).toHaveLength(1);
    expect(respuesta.body.data.pedido.creadoEn).toEqual(expect.any(String));
    expect(respuesta.body.data.pedido).not.toHaveProperty("cliente");
    expect(respuesta.body.data.pedido).not.toHaveProperty("mesa");
  });

  test("el seguimiento de un pedido inexistente devuelve NOT_FOUND", async () => {
    const respuesta = await solicitudGraphql(
      agente(),
      'query { pedido(id: "2147483647") { id estado } }',
    );

    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe("NOT_FOUND");
  });
});
