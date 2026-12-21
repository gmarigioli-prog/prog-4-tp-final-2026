import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("../../src/services/catalogo.service", () => ({
  listar: vi.fn(),
  obtener: vi.fn(),
  variedades: vi.fn(),
}));
vi.mock("../../src/services/pedidos.service", () => ({
  listarCola: vi.fn(),
  obtenerConItems: vi.fn(),
}));
vi.mock("../../src/services/comentarios.service", () => ({
  listar: vi.fn(),
}));

import * as catalogo from "../../src/services/catalogo.service";
import * as pedidos from "../../src/services/pedidos.service";
import * as comentarios from "../../src/services/comentarios.service";
import {
  consultaResolvers,
  resolverProductos,
} from "../../src/graphql/resolvers/consulta";
import { crearContexto } from "../../src/graphql/contexto";
import type { GraphQLResolveInfo } from "graphql";
import type { Request } from "express";
import { sesiones } from "../../src/middleware/sesion";

const contexto = crearContexto({ headers: {} } as Request);
const sidPersonal = "consulta-limite-personal";
const infoPedidos = { fieldName: "pedidos" } as GraphQLResolveInfo;
const infoResenas = { fieldName: "resenas" } as GraphQLResolveInfo;

function crearContextoPersonal() {
  sesiones.set(sidPersonal, {
    usuario: {
      id: 501,
      username: "barista_limite",
      rol: "barista",
      nombre: "Barista",
    },
    creadaEn: Date.now(),
    expiraEn: Date.now() + 60_000,
    expiraAbsolutaEn: Date.now() + 60_000,
    csrfToken: "token-test",
  });
  return crearContexto({
    headers: { cookie: `sid=${sidPersonal}` },
  } as Request);
}

describe("Límite de lista del catálogo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(catalogo.listar).mockResolvedValue([]);
  });

  test("usa 50 como límite predeterminado", async () => {
    await expect(resolverProductos({}, {}, contexto)).resolves.toEqual([]);

    expect(catalogo.listar).toHaveBeenCalledWith(
      { tipo: undefined, variedad: undefined, q: undefined },
      50,
    );
  });

  test("acepta el máximo 100 y rechaza valores fuera de 1–100", async () => {
    await resolverProductos({}, { limite: 100 }, contexto);
    expect(catalogo.listar).toHaveBeenCalledWith(
      { tipo: undefined, variedad: undefined, q: undefined },
      100,
    );

    await expect(
      Promise.resolve().then(() =>
        resolverProductos({}, { limite: 101 }, contexto),
      ),
    ).rejects.toMatchObject({ extensions: { code: "BAD_USER_INPUT" } });
    await expect(
      Promise.resolve().then(() =>
        resolverProductos({}, { limite: 0 }, contexto),
      ),
    ).rejects.toMatchObject({ extensions: { code: "BAD_USER_INPUT" } });
  });
});

describe("Límites de listas de pedidos y reseñas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(pedidos.listarCola).mockResolvedValue([]);
    vi.mocked(comentarios.listar).mockResolvedValue([]);
  });

  afterEach(() => {
    sesiones.delete(sidPersonal);
  });

  test("aplica 50 por defecto a pedidos y reseñas", async () => {
    const resolverPedidos = consultaResolvers.pedidos;
    const resolverResenas = consultaResolvers.resenas;
    if (
      typeof resolverPedidos !== "function" ||
      typeof resolverResenas !== "function"
    ) {
      throw new Error("Falta un resolver de listas GraphQL.");
    }

    const contextoPersonal = crearContextoPersonal();
    await expect(
      resolverPedidos({}, {}, contextoPersonal, infoPedidos),
    ).resolves.toEqual([]);
    await expect(
      resolverResenas({}, {}, contexto, infoResenas),
    ).resolves.toEqual([]);

    expect(pedidos.listarCola).toHaveBeenCalledWith(
      undefined,
      undefined,
      50,
    );
    expect(comentarios.listar).toHaveBeenCalledWith(50);
  });

  test("rechaza límites mayores a 100 antes de consultar los servicios", async () => {
    const resolverPedidos = consultaResolvers.pedidos;
    const resolverResenas = consultaResolvers.resenas;
    if (
      typeof resolverPedidos !== "function" ||
      typeof resolverResenas !== "function"
    ) {
      throw new Error("Falta un resolver de listas GraphQL.");
    }

    const contextoPersonal = crearContextoPersonal();
    await expect(
      Promise.resolve().then(() =>
        resolverPedidos(
          {},
          { limite: 101 },
          contextoPersonal,
          infoPedidos,
        ),
      ),
    ).rejects.toMatchObject({ extensions: { code: "BAD_USER_INPUT" } });
    await expect(
      Promise.resolve().then(() =>
        resolverResenas({}, { limite: 101 }, contexto, infoResenas),
      ),
    ).rejects.toMatchObject({ extensions: { code: "BAD_USER_INPUT" } });

    expect(pedidos.listarCola).not.toHaveBeenCalled();
    expect(comentarios.listar).not.toHaveBeenCalled();
  });
});
