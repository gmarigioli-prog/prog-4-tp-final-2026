import { afterAll, describe, expect, test } from "vitest";
import request from "supertest";
import app from "../../src/app";
import { pool } from "../../src/db";

describe("Transporte GraphQL", () => {
  afterAll(async () => {
    await pool.end();
  });

  test("POST /graphql acepta consultas JSON y responde con datos GraphQL", async () => {
    const respuesta = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({ query: "{ __typename }" });

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers["content-type"]).toMatch(/application\/json/);
    expect(respuesta.body.data.__typename).toBe("Query");
  });

  test("rechaza métodos distintos de POST en /graphql", async () => {
    const respuesta = await request(app)
      .put("/graphql")
      .set("Content-Type", "application/json")
      .send({ query: "{ __typename }" });

    expect(respuesta.status).toBe(405);
  });
});
