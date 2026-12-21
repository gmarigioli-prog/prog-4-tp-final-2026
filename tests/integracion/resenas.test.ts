import { beforeAll, describe, expect, test } from "vitest";
import {
  agente,
  crearUsuarioDePrueba,
  prepararBase,
  solicitudGraphql,
  tokenCsrf,
} from "../helpers";

const CONSULTA_RESENAS = "query { resenas { id autor texto calificacion } }";
const MUTACION_LOGIN =
  'mutation { login(username: "resena_publica", password: "Clave_Resena_2026!") { username rol } }';

describe("Reseñas en GraphQL", () => {
  beforeAll(async () => {
    await prepararBase();
  });

  test("Query.resenas sigue siendo pública", async () => {
    const respuesta = await solicitudGraphql(agente(), CONSULTA_RESENAS);
    expect(respuesta.body.data.resenas).toBeInstanceOf(Array);
  });

  test("crearResena rechaza visitantes sin sesión", async () => {
    const http = agente();
    const csrf = await tokenCsrf(http);
    const respuesta = await solicitudGraphql(
      http,
      'mutation { crearResena(autor: "Ana", texto: "Muy bueno", calificacion: 5) { id } }',
      undefined,
      csrf ?? undefined,
    );

    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe("UNAUTHENTICATED");
  });

  test("un usuario autenticado publica y consulta una reseña", async () => {
    await crearUsuarioDePrueba(
      "resena_publica",
      "Clave_Resena_2026!",
      "cliente",
    );
    const http = agente();
    const login = await solicitudGraphql(http, MUTACION_LOGIN);
    expect(login.body.data.login.username).toBe("resena_publica");

    const csrf = await tokenCsrf(http);
    const crear = await solicitudGraphql(
      http,
      'mutation { crearResena(autor: "Ana", texto: "Muy buen café", calificacion: 5) { id autor texto calificacion } }',
      undefined,
      csrf ?? undefined,
    );

    expect(crear.body.data.crearResena.texto).toBe("Muy buen café");
    const consulta = await solicitudGraphql(http, CONSULTA_RESENAS);
    expect(consulta.body.data.resenas).toContainEqual(
      expect.objectContaining({ texto: "Muy buen café" }),
    );
  });

  test("rechaza reseñas superiores a 500 caracteres", async () => {
    await crearUsuarioDePrueba(
      "resena_larga",
      "Clave_Resena_2026!",
      "cliente",
    );
    const http = agente();
    await solicitudGraphql(
      http,
      'mutation { login(username: "resena_larga", password: "Clave_Resena_2026!") { username } }',
    );
    const csrf = await tokenCsrf(http);
    const respuesta = await solicitudGraphql(
      http,
      `mutation { crearResena(autor: "Ana", texto: "${"x".repeat(501)}", calificacion: 5) { id } }`,
      undefined,
      csrf ?? undefined,
    );

    expect(respuesta.body.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
  });
});
