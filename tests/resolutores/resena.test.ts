import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Request } from "express";
import { sesiones } from "../../src/middleware/sesion";

vi.mock("../../src/services/comentarios.service", () => ({
  crear: vi.fn(),
}));

import * as comentarios from "../../src/services/comentarios.service";
import { crearContexto } from "../../src/graphql/contexto";
import { resolverCrearResena } from "../../src/graphql/resolvers/resena";

const usuario = {
  id: 501,
  username: "resena_test",
  rol: "cliente" as const,
  nombre: "Cliente de prueba",
};
const sid = "sesion-resena-test";
const solicitudAutenticada = {
  headers: { cookie: `sid=${sid}` },
} as Request;

describe("Resolver crearResena", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sesiones.set(sid, {
      usuario,
      creadaEn: Date.now(),
      expiraEn: Date.now() + 60_000,
      expiraAbsolutaEn: Date.now() + 60_000,
      csrfToken: "token-resena-test",
    });
  });

  afterEach(() => {
    sesiones.delete(sid);
  });

  test("requiere sesión activa", async () => {
    const contexto = crearContexto({ headers: {} } as Request);

    await expect(
      resolverCrearResena(
        {},
        { autor: "Ana", texto: "Muy bueno", calificacion: 5 },
        contexto,
      ),
    ).rejects.toMatchObject({
      extensions: { code: "UNAUTHENTICATED" },
    });
  });

  test("valida autor, texto y puntuación antes de delegar", async () => {
    const resena = {
      id: 1,
      autor: "Ana",
      texto: "Muy bueno",
      calificacion: 5,
      creado_en: new Date(),
    };
    vi.mocked(comentarios.crear).mockResolvedValue(resena);
    const contexto = crearContexto(solicitudAutenticada);

    await expect(
      resolverCrearResena(
        {},
        { autor: "Ana", texto: "Muy bueno", calificacion: 5 },
        contexto,
      ),
    ).resolves.toBe(resena);
    expect(comentarios.crear).toHaveBeenCalledWith({
      autor: "Ana",
      texto: "Muy bueno",
      calificacion: 5,
    });
  });

  test.each([
    [{ autor: "", texto: "Muy bueno", calificacion: 5 }],
    [{ autor: "Ana", texto: "No", calificacion: 5 }],
    [{ autor: "Ana", texto: "Muy bueno", calificacion: 0 }],
    [{ autor: "Ana", texto: "Muy bueno", calificacion: 1.5 }],
    [{ autor: "Ana", texto: "x".repeat(501), calificacion: 5 }],
  ])("convierte entrada inválida en BAD_USER_INPUT", async (entrada) => {
    const contexto = crearContexto(solicitudAutenticada);

    await expect(
      resolverCrearResena({}, entrada, contexto),
    ).rejects.toMatchObject({
      extensions: { code: "BAD_USER_INPUT" },
    });
    expect(comentarios.crear).not.toHaveBeenCalled();
  });
});
