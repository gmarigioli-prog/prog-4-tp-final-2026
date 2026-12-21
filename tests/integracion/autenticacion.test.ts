import { beforeAll, describe, expect, test } from "vitest";
import {
  agente,
  crearUsuarioDePrueba,
  prepararBase,
  solicitudGraphql,
  tokenCsrf,
} from "../helpers";

describe("Autenticación GraphQL", () => {
  beforeAll(async () => {
    await prepararBase();
    await crearUsuarioDePrueba(
      "autenticacion_graphql",
      "Clave_Graphql_2026!",
      "barista",
    );
  });

  test("Query.yo conserva la identidad de la sesión", async () => {
    const http = agente();
    await solicitudGraphql(
      http,
      'mutation { login(username: "autenticacion_graphql", password: "Clave_Graphql_2026!") { username } }',
    );

    const respuesta = await solicitudGraphql(
      http,
      "query { yo { id username rol nombre } }",
    );

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data.yo.username).toBe("autenticacion_graphql");
    expect(respuesta.body.data.yo).not.toHaveProperty("password");
  });

  test("Query.yo responde 401 si no hay sesión", async () => {
    const respuesta = await solicitudGraphql(
      agente(),
      "query { yo { username } }",
    );

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe("UNAUTHENTICATED");
  });

  test("Mutation.logout invalida la sesión y requiere token doble", async () => {
    const http = agente();
    await solicitudGraphql(
      http,
      'mutation { login(username: "autenticacion_graphql", password: "Clave_Graphql_2026!") { username } }',
    );
    const csrf = await tokenCsrf(http);
    const respuesta = await solicitudGraphql(
      http,
      "mutation { logout }",
      undefined,
      csrf ?? undefined,
    );
    const identidad = await solicitudGraphql(http, "query { yo { username } }");

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data.logout).toBe("Sesión cerrada.");
    expect(identidad.status).toBe(401);
  });
});
