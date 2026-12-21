import { afterEach, describe, expect, test, vi } from "vitest";
import type { Request } from "express";
import { sesiones } from "../../src/middleware/sesion";
import { crearContexto } from "../../src/graphql/contexto";
import { validarEntradaLogin } from "../../src/graphql/resolvers/usuario";
import { resolverLogout } from "../../src/graphql/resolvers/mutacion";
import { resolverYo } from "../../src/graphql/resolvers/consulta";

const usuario = {
  id: 501,
  username: "usuario_resolver",
  rol: "cliente" as const,
  nombre: "Usuario de prueba",
};
const sid = "sesion-usuario-resolver";

afterEach(() => {
  sesiones.delete(sid);
});

describe("Validación de entrada de login", () => {
  test("acepta credenciales de texto no vacías", () => {
    expect(
      validarEntradaLogin({
        username: "cliente",
        password: "clave-segura",
      }),
    ).toEqual({ username: "cliente", password: "clave-segura" });
  });

  test.each([
    { username: "", password: "clave" },
    { username: "cliente", password: "" },
    { username: 1, password: "clave" },
    { username: "cliente", password: null },
  ])("convierte credenciales inválidas en BAD_USER_INPUT", (entrada) => {
    expect(() => validarEntradaLogin(entrada)).toThrowError(
      expect.objectContaining({
        extensions: { code: "BAD_USER_INPUT" },
      }),
    );
  });

  test("Query.yo requiere sesión y devuelve solo su identidad pública", async () => {
    const anonimo = crearContexto({ headers: {} } as Request);
    expect(() => resolverYo({}, {}, anonimo)).toThrowError(
      expect.objectContaining({
        extensions: { code: "UNAUTHENTICATED", http: { status: 401 } },
      }),
    );

    sesiones.set(sid, {
      usuario,
      creadaEn: Date.now(),
      expiraEn: Date.now() + 60_000,
      expiraAbsolutaEn: Date.now() + 60_000,
      csrfToken: "token-test",
    });
    const autenticado = crearContexto({
      headers: { cookie: `sid=${sid}` },
    } as Request);
    expect(resolverYo({}, {}, autenticado)).toEqual(usuario);
  });

  test("Query.yo rechaza y elimina una sesión expirada", () => {
    sesiones.set(sid, {
      usuario,
      creadaEn: Date.now() - 120_000,
      expiraEn: Date.now() - 60_000,
      expiraAbsolutaEn: Date.now() + 60_000,
      csrfToken: "token-test",
    });
    const contexto = crearContexto({
      headers: { cookie: `sid=${sid}` },
    } as Request);

    expect(() => resolverYo({}, {}, contexto)).toThrowError(
      expect.objectContaining({
        extensions: { code: "UNAUTHENTICATED", http: { status: 401 } },
      }),
    );
    expect(sesiones.has(sid)).toBe(false);
  });

  test("Query.yo permite la identidad de roles no administrativos", () => {
    sesiones.set(sid, {
      usuario: { ...usuario, rol: "cliente" },
      creadaEn: Date.now(),
      expiraEn: Date.now() + 60_000,
      expiraAbsolutaEn: Date.now() + 60_000,
      csrfToken: "token-test",
    });
    const contexto = crearContexto({
      headers: { cookie: `sid=${sid}` },
    } as Request);

    const identidad = resolverYo({}, {}, contexto);
    expect(identidad.rol).toBe("cliente");
    expect(identidad).not.toHaveProperty("password");
  });

  test("Mutation.logout invalida la sesión y limpia sus cookies", async () => {
    sesiones.set(sid, {
      usuario,
      creadaEn: Date.now(),
      expiraEn: Date.now() + 60_000,
      expiraAbsolutaEn: Date.now() + 60_000,
      csrfToken: "token-test",
    });
    const req = { headers: { cookie: `sid=${sid}` } } as Request;
    const res = { cookie: vi.fn(), clearCookie: vi.fn() };
    const contexto = crearContexto(req, res);

    expect(resolverLogout({}, {}, contexto)).toBe("Sesión cerrada.");
    expect(sesiones.has(sid)).toBe(false);
    expect(res.clearCookie).toHaveBeenCalledWith("sid", { path: "/" });
    expect(res.clearCookie).toHaveBeenCalledWith(
      "csrf",
      expect.objectContaining({ path: "/", sameSite: "lax" }),
    );
  });
});
