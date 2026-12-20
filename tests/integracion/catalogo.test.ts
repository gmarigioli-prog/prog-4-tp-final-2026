import { beforeAll, describe, expect, test } from "vitest";
import { agente, prepararBase, solicitudGraphql } from "../helpers";

describe("Filtros de catálogo en GraphQL", () => {
  beforeAll(async () => {
    await prepararBase();
  });

  test("acepta filtros vacíos", async () => {
    const respuesta = await solicitudGraphql(
      agente(),
      "query { productos(filtro: {}) { id } }",
    );

    expect(respuesta.body.data.productos).toHaveLength(20);
  });

  test("combina tipo, variedad y búsqueda textual", async () => {
    const respuesta = await solicitudGraphql(
      agente(),
      "query { productos(filtro: { tipo: \"espresso\", variedad: \"Colombia\", texto: \"Pocillo\" }) { nombre } }",
    );

    expect(respuesta.body.data.productos).toEqual([
      { nombre: "Espresso Pocillo Colombia" },
    ]);
  });

  test("devuelve una lista vacía si ningún producto coincide", async () => {
    const respuesta = await solicitudGraphql(
      agente(),
      "query { productos(filtro: { texto: \"no existe\" }) { id } }",
    );

    expect(respuesta.body.data.productos).toEqual([]);
  });

  test("consulta las variedades disponibles del catálogo", async () => {
    const respuesta = await solicitudGraphql(agente(), "query { variedades }");

    expect(respuesta.body.data.variedades).toEqual([
      "Brasil",
      "Colombia",
      "Etiopía",
    ]);
  });
});
