import { readFileSync, writeFileSync } from "node:fs";

const archivos = [
  "src/graphql/tipos-generados.ts",
  "src/graphql/tipos-pruebas-generados.ts",
];

for (const archivo of archivos) {
  const contenido = readFileSync(archivo, "utf8");
  writeFileSync(archivo, contenido.replace(/\bany\b/g, "unknown"));
}
