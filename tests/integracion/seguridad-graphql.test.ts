import { beforeAll, describe, expect, test } from "vitest";
import {
  agente,
  crearUsuarioDePrueba,
  prepararBase,
  solicitudGraphql,
  tokenCsrf,
} from "../helpers";

describe("Protección CSRF de GraphQL", () => {
  beforeAll(async () => {
    await prepararBase();
  });

  test("rechaza mutaciones protegidas sin el token doble", async () => {
    const respuesta = await solicitudGraphql(
      agente(),
      'mutation { crearResena(autor: "Ana", texto: "Muy bueno", calificacion: 5) { id } }',
    );

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
  });

  test("permite llegar al resolver con el token doble válido", async () => {
    const http = agente();
    const csrf = await tokenCsrf(http);
    const respuesta = await solicitudGraphql(
      http,
      'mutation { crearResena(autor: "Ana", texto: "Muy bueno", calificacion: 5) { id } }',
      undefined,
      csrf ?? undefined,
    );

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe("UNAUTHENTICATED");
  });

  test("rechaza un token CSRF distinto al de la cookie", async () => {
    const http = agente();
    const csrf = await tokenCsrf(http);
    const respuesta = await solicitudGraphql(
      http,
      'mutation { crearResena(autor: "Ana", texto: "Muy bueno", calificacion: 5) { id } }',
      undefined,
      `${csrf}-incorrecto`,
    );

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
  });

  test("login queda exento del token doble y rota cookies SameSite=Lax", async () => {
    await crearUsuarioDePrueba(
      "csrf_login_test",
      "Clave_Csrf_2026!",
      "cliente",
    );
    const respuesta = await solicitudGraphql(
      agente(),
      'mutation { login(username: "csrf_login_test", password: "Clave_Csrf_2026!") { username } }',
    );

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data.login.username).toBe("csrf_login_test");
    const cookieHeader = respuesta.headers["set-cookie"];
    const cookies = Array.isArray(cookieHeader)
      ? cookieHeader
      : cookieHeader
        ? [cookieHeader]
        : [];
    expect(cookies).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^sid=.*SameSite=Lax/i),
        expect.stringMatching(/^csrf=.*SameSite=Lax/i),
      ]),
    );
  });

  test("la página entrega la cookie CSRF y ya no expone un endpoint de token", async () => {
    const pagina = await agente().get("/");
    const cookieHeader = pagina.headers["set-cookie"];
    const cookies = Array.isArray(cookieHeader)
      ? cookieHeader
      : cookieHeader
        ? [cookieHeader]
        : [];
    const endpoint = await agente().get("/api/csrf-token");

    expect(cookies).toEqual(
      expect.arrayContaining([expect.stringMatching(/^csrf=.*SameSite=Lax/i)]),
    );
    expect(endpoint.status).toBe(404);
    expect(endpoint.headers["set-cookie"]).toBeUndefined();
  });

  test("el servidor de pruebas registra las mutaciones de preparación", async () => {
    const respuesta = await solicitudGraphql(
      agente(),
      'query { __type(name: "Mutation") { fields { name } } }',
    );
    const campos = respuesta.body.data.__type.fields.map(
      (campo: { name: string }) => campo.name,
    );

    expect(campos).toContain("resetear");
    expect(campos).toContain("sembrar");
  });

  test("Apollo rechaza contenido que no sea JSON", async () => {
    const respuesta = await agente()
      .post("/graphql")
      .set("Content-Type", "text/plain")
      .send('{"query":"{ __typename }"}');

    expect(respuesta.status).toBeGreaterThanOrEqual(400);
  });

  test("Apollo acepta JSON y cabecera de preflight", async () => {
    const json = await agente()
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({ query: "{ __typename }" });
    const preflight = await agente()
      .post("/graphql")
      .set("Content-Type", "application/x-www-form-urlencoded")
      .set("Apollo-Require-Preflight", "true")
      .send({ query: "{ __typename }" });

    expect(json.status).toBe(200);
    expect(json.body.data.__typename).toBe("Query");
    expect(preflight.status).toBe(200);
    expect(preflight.body.data.__typename).toBe("Query");
  });

  test("rechaza batching", async () => {
    const batching = await agente()
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send([{ query: "{ __typename }" }, { query: "{ __typename }" }]);

    expect(batching.status).toBe(400);
  });

  test.each([
    ["productos", "query { productos(limite: 101) { id } }"],
    ["reseñas", "query { resenas(limite: 101) { id } }"],
    ["límite mínimo", "query { productos(limite: 0) { id } }"],
  ])("rechaza %s fuera del rango admitido", async (_caso, query) => {
    const respuesta = await solicitudGraphql(agente(), query);

    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
  });

  test("aplica el límite explícito a los resultados del catálogo", async () => {
    const respuesta = await solicitudGraphql(
      agente(),
      "query { productos(limite: 1) { id } }",
    );

    expect(respuesta.body.errors).toBeUndefined();
    expect(respuesta.body.data.productos).toHaveLength(1);
  });

  test.each([
    [
      "profundidad",
      'query { __type(name: "Producto") { fields { type { ofType { ofType { ofType { ofType { ofType { name } } } } } } } } }',
    ],
    [
      "alias",
      `query { ${Array.from({ length: 11 }, (_, indice) => `a${indice}: productos { id }`).join(" ")} }`,
    ],
    [
      "costo",
      `query { productos { ${Array.from({ length: 1001 }, () => "id").join(" ")} } }`,
    ],
  ])("rechaza operaciones que exceden el límite de %s", async (_limite, query) => {
    const respuesta = await solicitudGraphql(agente(), query);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe(
      "GRAPHQL_VALIDATION_FAILED",
    );
  });

  test("normaliza errores internos sin revelar detalles de PostgreSQL", async () => {
    const respuesta = await solicitudGraphql(
      agente(),
      'query { pedido(id: "no-es-un-entero") { id } }',
    );
    const mensaje = respuesta.body.errors?.[0]?.message ?? "";

    expect(respuesta.status).toBe(200);
    expect(mensaje).toBe("Error interno del servidor.");
    expect(mensaje).not.toMatch(/postgres|password|stack|integer/i);
  });
});
