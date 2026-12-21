import { describe, expect, test } from "vitest";
import type { Request } from "express";
import { crearContexto } from "../../src/graphql/contexto";

function solicitud(cookie?: string): Request {
  return {
    headers: cookie ? { cookie } : {},
  } as Request;
}

describe("Contexto GraphQL", () => {
  test("expone identidad anónima y crea loaders aislados por solicitud", () => {
    const primero = crearContexto(solicitud());
    const segundo = crearContexto(solicitud());

    expect(primero.usuario).toBeNull();
    expect(primero.sesion).toBeNull();
    expect(primero.loaders).not.toBe(segundo.loaders);
    expect(primero.loaders.itemsPedido).not.toBe(segundo.loaders.itemsPedido);
  });
});
