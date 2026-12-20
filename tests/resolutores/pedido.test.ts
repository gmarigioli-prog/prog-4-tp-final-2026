import { beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("../../src/services/pedidos.service", () => ({
  crear: vi.fn(),
}));

import * as pedidos from "../../src/services/pedidos.service";
import { resolverCrearPedido } from "../../src/graphql/resolvers/mutacion";
import { crearContexto } from "../../src/graphql/contexto";
import type { Request } from "express";

const contexto = crearContexto({ headers: {} } as Request);
const itemValido = [{ productoId: 1, cantidad: 2 }];

describe("Resolver crearPedido", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("valida y delega mesa, cliente e items al servicio", async () => {
    const pedido = {
      id: 1,
      mesa: "3",
      cliente: "Ana",
      estado: "abierto",
      total: 1000,
      creado_en: new Date(),
      items: [],
    };
    vi.mocked(pedidos.crear).mockResolvedValue(pedido);

    await expect(
      resolverCrearPedido(
        {},
        { mesa: "3", cliente: "Ana", items: itemValido },
        contexto,
      ),
    ).resolves.toBe(pedido);
    expect(pedidos.crear).toHaveBeenCalledWith({
      mesa: "3",
      cliente: "Ana",
      items: itemValido,
    });
  });

  test.each([
    [{ mesa: null, cliente: "Ana", items: itemValido }],
    [{ mesa: "3", cliente: null, items: itemValido }],
    [{ mesa: "0", cliente: "Ana", items: itemValido }],
    [{ mesa: "3", cliente: "Ana", items: [{ productoId: 1, cantidad: 0 }] }],
  ])("rechaza entrada inválida con BAD_USER_INPUT: %o", async (entrada) => {
    await expect(
      resolverCrearPedido({}, entrada, contexto),
    ).rejects.toMatchObject({
      extensions: { code: "BAD_USER_INPUT" },
    });
    expect(pedidos.crear).not.toHaveBeenCalled();
  });
});
