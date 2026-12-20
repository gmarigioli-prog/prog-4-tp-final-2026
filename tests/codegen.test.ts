import { execSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as ts from "typescript";
import { expect, test } from "vitest";

const raiz = process.cwd();
const archivos = [
  "src/graphql/tipos-generados.ts",
  "src/graphql/tipos-pruebas-generados.ts",
];

function generarTipos(): Buffer[] {
  execSync(
    process.platform === "win32" ? "npm.cmd run codegen" : "npm run codegen",
    { cwd: raiz, stdio: "pipe" },
  );
  return archivos.map((archivo) => readFileSync(join(raiz, archivo)));
}

function archivosTypeScript(directorio: string): string[] {
  return readdirSync(directorio, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = join(directorio, entrada.name);
    if (entrada.isDirectory()) return archivosTypeScript(ruta);
    return entrada.isFile() && ruta.endsWith(".ts") ? [ruta] : [];
  });
}

test(
  "Codegen es reproducible y no emite tipos any",
  () => {
    const primeraGeneracion = generarTipos();
    const segundaGeneracion = generarTipos();

    expect(segundaGeneracion).toEqual(primeraGeneracion);
    for (const contenido of segundaGeneracion) {
      expect(contenido.toString("utf8")).not.toMatch(/\bany\b/);
    }
  },
  120_000,
);

test("el código fuente no declara tipos any", () => {
  const fuentes = archivosTypeScript(join(raiz, "src"));
  const archivosConAny = fuentes.filter((archivo) => {
    const texto = readFileSync(archivo, "utf8");
    const fuente = ts.createSourceFile(
      archivo,
      texto,
      ts.ScriptTarget.Latest,
      true,
    );
    let contieneAny = false;
    const visitar = (nodo: ts.Node): void => {
      if (nodo.kind === ts.SyntaxKind.AnyKeyword) contieneAny = true;
      ts.forEachChild(nodo, visitar);
    };
    visitar(fuente);
    return contieneAny;
  });

  expect(archivosConAny).toEqual([]);
});
