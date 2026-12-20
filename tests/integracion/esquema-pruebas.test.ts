import { readFileSync } from "node:fs";
import { buildSchema, extendSchema, parse } from "graphql";
import { describe, expect, test } from "vitest";

const sdlProduccion = readFileSync(
  "src/graphql/schema.graphql",
  "utf8",
);

describe("SDL exclusivo de pruebas", () => {
  test("resetear y sembrar solo existen al extender el esquema en test", () => {
    const esquemaProduccion = buildSchema(sdlProduccion);
    const camposProduccion = Object.keys(
      esquemaProduccion.getMutationType()?.getFields() ?? {},
    );
    const sdlPruebas = readFileSync(
      "src/graphql/esquema-pruebas.graphql",
      "utf8",
    );
    const esquemaPruebas = extendSchema(
      esquemaProduccion,
      parse(sdlPruebas),
    );
    const camposPruebas = Object.keys(
      esquemaPruebas.getMutationType()?.getFields() ?? {},
    );

    expect(camposProduccion).not.toContain("resetear");
    expect(camposProduccion).not.toContain("sembrar");
    expect(camposPruebas).toContain("resetear");
    expect(camposPruebas).toContain("sembrar");
  });
});
