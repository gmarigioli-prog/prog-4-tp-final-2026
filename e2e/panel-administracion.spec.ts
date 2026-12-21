import { expect, test } from "@playwright/test";

test("el panel inicia y cierra sesión mediante GraphQL", async ({ page }) => {
  const operaciones = new Set<string>();
  page.on("request", (solicitud) => {
    if (!solicitud.url().endsWith("/graphql")) return;
    const cuerpo = solicitud.postData() ?? "";
    if (cuerpo.includes("login(")) operaciones.add("login");
    if (cuerpo.includes("yo {")) operaciones.add("yo");
    if (cuerpo.includes("logout")) operaciones.add("logout");
  });

  await page.goto("/admin.html");
  await page.locator("#login-usuario").fill("admin");
  await page.locator("#login-password").fill("admin");
  await page.locator("#form-login button[type=submit]").click();
  await expect(page.locator("#vista-panel")).toBeVisible();
  await page.locator("#btn-logout").click();
  await expect(page.locator("#vista-login")).toBeVisible();
  await expect(page.locator("#vista-panel")).toBeHidden();

  expect(Array.from(operaciones)).toEqual(
    expect.arrayContaining(["login", "yo", "logout"]),
  );
});

test("un rol no administrativo no accede a recursos del panel", async ({
  page,
}) => {
  await page.goto("/admin.html");
  await page.locator("#login-usuario").fill("barista");
  await page.locator("#login-password").fill("cafe123");

  const respuestaUsuarios = page.waitForResponse(
    (respuesta) =>
      respuesta.url().endsWith("/api/admin/usuarios") &&
      respuesta.request().method() === "GET",
  );
  await page.locator("#form-login button[type=submit]").click();

  await expect(page.locator("#vista-panel")).toBeVisible();
  expect((await respuestaUsuarios).status()).toBe(403);
});
