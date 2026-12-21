import { test, beforeAll as before, describe } from "vitest";
import assert from "node:assert/strict";
import {
  agente,
  prepararBase,
  crearUsuarioDePrueba,
  solicitudGraphql,
  tokenCsrf,
} from "./helpers";

/**
 * Tests de autenticación.
 *
 * NO dependen de las contraseñas de la carga inicial: cada usuario de prueba
 * se crea con una contraseña conocida. Así el grupo puede cambiar (o
 * strengthen) las credenciales de ejemplo sin romper la suite.
 */

describe("Autenticación", () => {
  before(async () => {
    await prepararBase();
  });

  test("el login con credenciales válidas devuelve la sesión", async () => {
    await crearUsuarioDePrueba("func_admin", "Clave_Funcional_2024!", "admin");
    const res = await solicitudGraphql(
      agente(),
      'mutation { login(username: "func_admin", password: "Clave_Funcional_2024!") { username rol } }',
    );

    assert.equal(res.status, 200);
    assert.equal(res.body.data.login.username, "func_admin");
    assert.equal(res.body.data.login.rol, "admin");
  });

  test("Query.yo devuelve el usuario de la sesión", async () => {
    await crearUsuarioDePrueba(
      "func_barista",
      "Clave_Funcional_2024!",
      "barista",
    );

    const http = agente();
    await solicitudGraphql(
      http,
      'mutation { login(username: "func_barista", password: "Clave_Funcional_2024!") { username } }',
    );

    const res = await solicitudGraphql(http, "query { yo { username rol } }");
    assert.equal(res.status, 200);
    assert.equal(res.body.data.yo.username, "func_barista");
    assert.equal(res.body.data.yo.rol, "barista");
  });

  test("un password incorrecto es rechazado", async () => {
    await crearUsuarioDePrueba("func_mal", "Clave_Funcional_2024!", "barista");
    const res = await solicitudGraphql(
      agente(),
      'mutation { login(username: "func_mal", password: "contraseña-equivocada") { username } }',
    );
    assert.equal(res.status, 401);
    assert.equal(
      res.body.errors?.[0]?.message,
      "Usuario o contraseña incorrectos.",
    );
  });

  test("un usuario inexistente es rechazado", async () => {
    const res = await solicitudGraphql(
      agente(),
      'mutation { login(username: "usuario-fantasma", password: "loquesea") { username } }',
    );
    assert.equal(res.status, 401);
    assert.equal(
      res.body.errors?.[0]?.message,
      "Usuario o contraseña incorrectos.",
    );
  });

  test("Mutation.login crea sesión para el flujo público de reseñas", async () => {
    await crearUsuarioDePrueba(
      "publico_login",
      "Clave_Publica_2026!",
      "cliente",
    );
    const http = agente();
    const res = await solicitudGraphql(
      http,
      "mutation Login($username: String, $password: String) { login(username: $username, password: $password) { id username rol nombre } }",
      { username: "publico_login", password: "Clave_Publica_2026!" },
    );

    assert.equal(res.status, 200);
    assert.equal(res.body.data.login.username, "publico_login");
    const cookies = res.headers["set-cookie"];
    assert.ok(
      Array.isArray(cookies) &&
        cookies.some((cookie) => cookie.startsWith("sid=")),
    );
    assert.ok(
      Array.isArray(cookies) &&
        cookies.some((cookie) => cookie.startsWith("csrf=")),
    );
  });

  test("Mutation.login devuelve BAD_USER_INPUT para entradas Zod inválidas", async () => {
    const res = await solicitudGraphql(
      agente(),
      "mutation Login($username: String, $password: String) { login(username: $username, password: $password) { id } }",
      { username: "", password: "" },
    );

    assert.equal(res.body.errors?.[0]?.extensions?.code, "BAD_USER_INPUT");
  });

  test("sin sesión, Query.yo responde 401", async () => {
    const res = await solicitudGraphql(agente(), "query { yo { username } }");
    assert.equal(res.status, 401);
    assert.equal(res.body.errors?.[0]?.extensions?.code, "UNAUTHENTICATED");
  });

  test("Mutation.logout invalida la sesión", async () => {
    await crearUsuarioDePrueba("func_logout", "Clave_Funcional_2024!", "mozo");

    const http = agente();
    await solicitudGraphql(
      http,
      'mutation { login(username: "func_logout", password: "Clave_Funcional_2024!") { username } }',
    );

    const sinToken = await solicitudGraphql(http, "mutation { logout }");
    assert.equal(sinToken.status, 403);

    const csrf = await tokenCsrf(http);

    const res = await solicitudGraphql(
      http,
      "mutation { logout }",
      undefined,
      csrf ?? undefined,
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.data.logout, "Sesión cerrada.");
    const identidad = await solicitudGraphql(http, "query { yo { username } }");
    assert.equal(identidad.status, 401);
  });
});
