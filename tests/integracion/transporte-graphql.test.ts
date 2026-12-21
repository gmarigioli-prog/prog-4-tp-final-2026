import { describe, expect, test } from "vitest";
import request from "supertest";
import app from "../../src/app";

describe("Límite del cuerpo HTTP de GraphQL", () => {
  test("acepta cuerpos menores a 100 KB y rechaza los mayores", async () => {
    const permitido = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({ query: `{ __typename }${" ".repeat(80 * 1024)}` });
    const exceso = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({ query: "{ __typename }", relleno: "x".repeat(100 * 1024) });
    const excesoUrlencoded = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/x-www-form-urlencoded")
      .send({ query: "{ __typename }", relleno: "x".repeat(100 * 1024) });

    expect(permitido.status).toBe(200);
    expect(exceso.status).toBe(413);
    expect(excesoUrlencoded.status).toBe(413);
  });
});
