const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");

const matriz = readFileSync(
  join(__dirname, "../../specs/002-migracion-graphql/matriz-pruebas-migracion.md"),
  "utf8",
);

test("la matriz conserva los 57 casos existentes y los casos acordados", () => {
  const filas = matriz
    .split(/\r?\n/)
    .filter((linea) => /^\| [A-Z]{2,3}-\d{2} \|/.test(linea));
  const ids = filas.map((linea) => linea.split("|")[1].trim());
  const originales = ids.filter(
    (id) => !["PED-06", "PED-07", "PUB-01", "RES-01", "RES-02"].includes(id),
  );

  assert.equal(new Set(ids).size, ids.length, "Los IDs de caso deben ser únicos.");
  assert.equal(originales.length, 57, "No se deben perder casos existentes.");
  for (const id of ["PED-06", "PED-07", "PUB-01", "RES-01", "RES-02"]) {
    assert.ok(ids.includes(id), `Falta el caso acordado ${id}.`);
  }
  for (const fila of filas) {
    const columnas = fila.split("|").map((columna) => columna.trim());
    assert.equal(columnas.length, 6, `Fila inválida: ${fila}`);
    assert.ok(columnas[2], `Falta descripción del caso: ${fila}`);
    assert.ok(columnas[3], `Falta contrato o resultado: ${fila}`);
    assert.ok(columnas[4], `Falta destino de migración: ${fila}`);
  }
});
