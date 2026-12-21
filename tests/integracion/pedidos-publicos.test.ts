import { beforeAll, describe, expect, test } from "vitest";
import {
  agente,
  crearUsuarioDePrueba,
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

  test("el seguimiento básico es público y los ítems requieren rol de personal", async () => {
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
    const consultaBasica = await solicitudGraphql(
      agente(),
      `query {
        pedido(id: "${idPedido}") { id estado total creadoEn }
      }`,
    );

    expect(consultaBasica.body.errors).toBeUndefined();
    expect(consultaBasica.body.data.pedido.estado).toBe("PENDIENTE");
    expect(consultaBasica.body.data.pedido.creadoEn).toEqual(expect.any(String));
    expect(consultaBasica.body.data.pedido).not.toHaveProperty("cliente");
    expect(consultaBasica.body.data.pedido).not.toHaveProperty("mesa");

    const consultaItemsAnonima = await solicitudGraphql(
      agente(),
      `query { pedido(id: "${idPedido}") { items { cantidad } } }`,
    );
    expect(
      consultaItemsAnonima.body.errors?.[0]?.extensions?.code,
    ).toBe("UNAUTHENTICATED");

    await crearUsuarioDePrueba(
      "pedido_seguimiento_cliente",
      "Clave_Pedido_2026!",
      "cliente",
    );
    const cliente = agente();
    await solicitudGraphql(
      cliente,
      'mutation { login(username: "pedido_seguimiento_cliente", password: "Clave_Pedido_2026!") { username } }',
    );
    const consultaItemsCliente = await solicitudGraphql(
      cliente,
      `query { pedido(id: "${idPedido}") { items { cantidad } } }`,
    );
    expect(consultaItemsCliente.body.errors?.[0]?.extensions?.code).toBe(
      "FORBIDDEN",
    );

    await crearUsuarioDePrueba(
      "pedido_seguimiento_staff",
      "Clave_Pedido_2026!",
      "barista",
    );
    const staff = agente();
    await solicitudGraphql(
      staff,
      'mutation { login(username: "pedido_seguimiento_staff", password: "Clave_Pedido_2026!") { username } }',
    );
    const consultaItemsStaff = await solicitudGraphql(
      staff,
      `query { pedido(id: "${idPedido}") { items { cantidad producto { id nombre } } } }`,
    );
    expect(consultaItemsStaff.body.errors).toBeUndefined();
    expect(consultaItemsStaff.body.data.pedido.items).toHaveLength(1);
    expect(
      consultaItemsStaff.body.data.pedido.items[0].producto.nombre,
    ).toBeTruthy();

    const pedidosConLimiteInvalido = await solicitudGraphql(
      staff,
      "query { pedidos(limite: 101) { id } }",
    );
    expect(pedidosConLimiteInvalido.body.errors?.[0]?.extensions?.code).toBe(
      "BAD_USER_INPUT",
    );
    const pedidosLimitados = await solicitudGraphql(
      staff,
      "query { pedidos(limite: 1) { id } }",
    );
    expect(pedidosLimitados.body.errors).toBeUndefined();
    expect(pedidosLimitados.body.data.pedidos.length).toBeLessThanOrEqual(1);
  });

  test("el seguimiento de un pedido inexistente devuelve NOT_FOUND", async () => {
    const respuesta = await solicitudGraphql(
      agente(),
      'query { pedido(id: "2147483647") { id estado } }',
    );

    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe("NOT_FOUND");
  });
});
