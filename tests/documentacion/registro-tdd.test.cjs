const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");

const registro = readFileSync(
  join(__dirname, "../../specs/002-migracion-graphql/registro-tdd.md"),
  "utf8",
);

test("el registro TDD conserva la línea base y los ciclos ejecutados", () => {
  for (const evidencia of [
    "npm test",
    "28/28",
    "npm run test:seguridad",
    "29/29",
    "T007",
    "T015",
    "rojo",
    "verde",
  ]) {
    assert.ok(
      registro.toLowerCase().includes(evidencia.toLowerCase()),
      `Falta evidencia: ${evidencia}`,
    );
  }
});
