import { describe, expect, test } from "vitest";
import { agente, solicitudGraphql, tokenCsrf } from "./helpers";

describe("Helper de solicitudes GraphQL", () => {
  test("conserva cookies de sesión entre solicitudes del mismo agente", async () => {
    const http = agente();
    const token = await tokenCsrf(http);

    expect(token).toBeTruthy();
    const respuesta = await solicitudGraphql(http, "{ __typename }");

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data.__typename).toBe("Query");
  });

  test("envía variables JSON y permite adjuntar el token CSRF", async () => {
    const http = agente();
    const token = await tokenCsrf(http);
    const respuesta = await solicitudGraphql(
      http,
      "query Eco($valor: String!) { eco(valor: $valor) }",
      { valor: "prueba" },
      token ?? undefined,
    );

    expect(respuesta.headers["content-type"]).toMatch(/application\/json/);
    expect(respuesta.body).toHaveProperty("errors");
  });
});
