const assert = require("node:assert/strict");
const { existsSync, readFileSync, readdirSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");

const raiz = join(__dirname, "..");
const paquete = JSON.parse(readFileSync(join(raiz, "package.json"), "utf8"));

test("las dependencias GraphQL y de pruebas quedan fijadas exactamente", () => {
  const versiones = {
    "@apollo/server": "4.13.0",
    graphql: "16.15.0",
    dataloader: "2.2.3",
    zod: "4.1.12",
    "@graphql-codegen/cli": "6.0.0",
    "@graphql-codegen/typescript": "5.0.6",
    "@graphql-codegen/typescript-resolvers": "5.1.3",
    vitest: "3.2.4",
    vite: "6.4.0",
    supertest: "7.1.4",
    "@playwright/test": "1.58.2",
    typescript: "5.7.2",
  };

  for (const [nombre, version] of Object.entries(versiones)) {
    const actual =
      paquete.dependencies?.[nombre] ?? paquete.devDependencies?.[nombre];
    assert.equal(actual, version, `${nombre} debe fijarse en ${version}.`);
  }
});

test("los scripts de validación y sus configuraciones existen", () => {
  for (const nombre of ["codegen", "typecheck", "test", "test:seguridad", "test:e2e"]) {
    assert.equal(typeof paquete.scripts?.[nombre], "string", `Falta npm run ${nombre}.`);
  }
  assert.match(paquete.scripts["test:configuracion"], /registro-tdd\.test\.cjs/);
  for (const ruta of ["vitest.config.ts", "codegen.ts", "playwright.config.ts"]) {
    assert.ok(existsSync(join(raiz, ruta)), `Falta ${ruta}.`);
  }

  const vitest = readFileSync(join(raiz, "vitest.config.ts"), "utf8");
  assert.match(vitest, /maxWorkers:\s*1/);
  assert.match(vitest, /fileParallelism:\s*false/);
  assert.match(vitest, /tests\/\*\*\/\*\.test\.ts/);
});

test("las suites TypeScript registran pruebas con Vitest", () => {
  const buscarTests = (directorio) =>
    readdirSync(directorio, { withFileTypes: true }).flatMap((entrada) => {
      const ruta = join(directorio, entrada.name);
      if (entrada.isDirectory()) return buscarTests(ruta);
      return entrada.isFile() && entrada.name.endsWith(".test.ts") ? [ruta] : [];
    });

  const pruebas = buscarTests(join(raiz, "tests"));
  assert.ok(pruebas.length > 0);
  for (const archivo of pruebas) {
    const contenido = readFileSync(archivo, "utf8");
    assert.doesNotMatch(contenido, /from ["']node:test["']/);
    assert.match(contenido, /from ["']vitest["']/);
  }
  assert.doesNotMatch(
    readFileSync(join(raiz, "tests/helpers.ts"), "utf8"),
    /from ["']node:test["']/,
  );
});

test("Docker instala las dependencias desde el lockfile", () => {
  const dockerfile = readFileSync(join(raiz, "Dockerfile"), "utf8");

  assert.match(
    dockerfile,
    /COPY package\.json package-lock\.json tsconfig\.json codegen\.ts vitest\.config\.ts playwright\.config\.ts/,
  );
  assert.match(dockerfile, /npm ci/);
  assert.doesNotMatch(dockerfile, /COPY docker-compose\.yml Dockerfile/);
});

test("los ignore files excluyen artefactos generados y secretos locales", () => {
  const gitignore = readFileSync(join(raiz, ".gitignore"), "utf8");
  const dockerignore = readFileSync(join(raiz, ".dockerignore"), "utf8");

  for (const patron of ["node_modules/", "dist/", "build/", "coverage/", "*.log", ".env*"]) {
    assert.ok(gitignore.includes(patron), `Falta ${patron} en .gitignore.`);
  }
  for (const patron of ["node_modules/", ".git/", "Dockerfile*", ".dockerignore", "*.log*", ".env*", "coverage/"]) {
    assert.ok(dockerignore.includes(patron), `Falta ${patron} en .dockerignore.`);
  }
});

test("Codegen genera los módulos desde los SDL de producción y pruebas", () => {
  const configuracion = readFileSync(join(raiz, "codegen.ts"), "utf8");

  assert.match(configuracion, /src\/graphql\/schema\.graphql/);
  assert.match(configuracion, /src\/graphql\/esquema-pruebas\.graphql/);
  assert.match(configuracion, /src\/graphql\/tipos-generados\.ts/);
  assert.match(configuracion, /src\/graphql\/tipos-pruebas-generados\.ts/);
  assert.match(configuracion, /Producto: "\.\.\/tipos#Producto"/);
  assert.match(configuracion, /PedidoConItems: "\.\.\/tipos#PedidoConItems"/);
  assert.match(paquete.scripts.codegen, /normalizar-tipos-codegen/);
});

test("Playwright usa un puerto configurable y espera la ruta de salud", () => {
  const configuracion = readFileSync(join(raiz, "playwright.config.ts"), "utf8");

  assert.match(configuracion, /APP_PORT/);
  assert.match(configuracion, /\/api\/salud/);
  assert.match(paquete.scripts["test:e2e"], /playwright/);
});
