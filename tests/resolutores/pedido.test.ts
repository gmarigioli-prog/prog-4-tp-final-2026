import { beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("../../src/services/pedidos.service", () => ({
  crear: vi.fn(),
  cambiarEstado: vi.fn(),
}));

import * as pedidos from "../../src/services/pedidos.service";
import {
  resolverCambiarEstadoPedido,
  resolverCrearPedido,
} from "../../src/graphql/resolvers/mutacion";
import {
  pedidoConItemsResolvers,
  pedidoItemResolvers,
  pedidoResolvers,
  pedidoSeguimientoResolvers,
} from "../../src/graphql/resolvers/pedido";
import { crearContexto } from "../../src/graphql/contexto";
import type { GraphQLResolveInfo } from "graphql";
import type { Request } from "express";
import { sesiones } from "../../src/middleware/sesion";

const usuarioBarista = {
  id: 502,
  username: "barista_resolver",
  rol: "barista" as const,
  nombre: "Barista de prueba",
};
const sidBarista = "sesion-barista-resolver";

const contexto = crearContexto({ headers: {} } as Request);
const itemValido = [{ productoId: 1, cantidad: 2 }];
const pedidoBase = {
  id: 1,
  mesa: "3",
  cliente: "Ana",
  estado: "PENDIENTE",
  total: 1000,
  creado_en: new Date(),
};

describe("Autorización de campos relacionados de pedidos", () => {
  test("requiere personal en las relaciones de ítems y producto", async () => {
    vi.spyOn(contexto.loaders.itemsPedido, "load").mockResolvedValue([]);
    vi.spyOn(contexto.loaders.productos, "load").mockResolvedValue(null);
    const resolverPedidoItems = pedidoResolvers.items;
    const resolverPedidoConItems = pedidoConItemsResolvers.items;
    const resolverPedidoSeguimiento = pedidoSeguimientoResolvers.items;
    const resolverProductoPedido = pedidoItemResolvers.producto;
    const info = { fieldName: "items" } as GraphQLResolveInfo;

    if (
      typeof resolverPedidoItems !== "function" ||
      typeof resolverPedidoConItems !== "function" ||
      typeof resolverPedidoSeguimiento !== "function" ||
      typeof resolverProductoPedido !== "function"
    ) {
      throw new Error("Falta un resolver de campos sensibles de pedidos.");
    }

    await expect(
      Promise.resolve().then(() =>
        resolverPedidoItems(pedidoBase, {}, contexto, info),
      ),
    ).rejects.toMatchObject({ extensions: { code: "UNAUTHENTICATED" } });
    await expect(
      Promise.resolve().then(() =>
        resolverPedidoConItems(
        { ...pedidoBase, items: [] },
        {},
        contexto,
        info,
        ),
      ),
    ).rejects.toMatchObject({ extensions: { code: "UNAUTHENTICATED" } });
    await expect(
      Promise.resolve().then(() =>
        resolverPedidoSeguimiento(
          { ...pedidoBase, items: [] },
          {},
          contexto,
          info,
        ),
      ),
    ).rejects.toMatchObject({ extensions: { code: "UNAUTHENTICATED" } });
    await expect(
      Promise.resolve().then(() =>
        resolverProductoPedido(
          {
            id: 1,
            pedido_id: 1,
            producto_id: 1,
            cantidad: 1,
            precio_unitario: 1000,
            producto_nombre: "Café de prueba",
          },
          {},
          contexto,
          info,
        ),
      ),
    ).rejects.toMatchObject({ extensions: { code: "UNAUTHENTICATED" } });
  });
});

describe("Resolver crearPedido", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Resolver cambiarEstadoPedido", () => {
    beforeEach(() => {
      vi.clearAllMocks();
      sesiones.set(sidBarista, {
        usuario: usuarioBarista,
        creadaEn: Date.now(),
        expiraEn: Date.now() + 60_000,
        expiraAbsolutaEn: Date.now() + 60_000,
        csrfToken: "token-test",
      });
    });

    test("valida y delega la transición al servicio", async () => {
      const pedido = {
        id: 1,
        mesa: "3",
        cliente: "Ana",
        estado: "EN_PREPARACION",
        total: 1000,
        creado_en: new Date(),
        items: [],
      };
      vi.mocked(pedidos.cambiarEstado).mockResolvedValue(pedido);
      const contextoBarista = crearContexto({
        headers: { cookie: `sid=${sidBarista}` },
      } as Request);

      await expect(
        resolverCambiarEstadoPedido(
          {},
          { id: "1", estado: "EN_PREPARACION" },
          contextoBarista,
        ),
      ).resolves.toBe(pedido);
      expect(pedidos.cambiarEstado).toHaveBeenCalledWith(
        1,
        "EN_PREPARACION",
      );
    });

    test("convierte un estado desconocido en BAD_USER_INPUT sin llamar al servicio", async () => {
      const contextoBarista = crearContexto({
        headers: { cookie: `sid=${sidBarista}` },
      } as Request);

      await expect(
        resolverCambiarEstadoPedido(
          {},
          { id: "1", estado: "ESTADO_DESCONOCIDO" },
          contextoBarista,
        ),
      ).rejects.toMatchObject({
        extensions: { code: "BAD_USER_INPUT" },
      });
      expect(pedidos.cambiarEstado).not.toHaveBeenCalled();
    });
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
