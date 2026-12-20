import { beforeAll, describe, expect, test } from "vitest";
import {
  agente,
  prepararBase,
  solicitudGraphql,
  tokenCsrf,
} from "../helpers";

async function cantidadPedidos(): Promise<number> {
  const respuesta = await solicitudGraphql(
    agente(),
    "query { pedidos { id } }",
  );
  return respuesta.body.data.pedidos.length as number;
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
});
