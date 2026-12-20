import { expect, test } from "@playwright/test";

test("visitante inicia sesión para publicar una reseña", async ({ page }) => {
  await page.goto("/");
  await page.locator("#resena-autor").fill("Cliente E2E");
  await page.locator("#resena-texto").fill("Una experiencia excelente");
  await page.locator("#form-resena button[type=submit]").click();

  await expect(page.locator("#login-publico-form")).toBeVisible();
  await page.locator("#login-publico-usuario").fill("barista");
  await page.locator("#login-publico-contrasena").fill("cafe123");
  await page.locator("#login-publico-form button[type=submit]").click();

  await expect(page.locator("#login-publico-form")).toBeHidden();
  await expect(page.locator("#form-resena")).toBeVisible();
  await page.locator("#form-resena button[type=submit]").click();
  await expect(page.locator("#resena-feedback")).toContainText(
    "Gracias por tu reseña",
  );
});

test("el sitio consulta el catálogo y envía el pedido mediante GraphQL", async ({
  page,
}) => {
  let envioPedidoGraphql = false;
  page.on("request", (solicitud) => {
    if (
      solicitud.url().endsWith("/graphql") &&
      solicitud.postData()?.includes("crearPedido")
    ) {
      envioPedidoGraphql = true;
    }
  });

  await page.goto("/");
  await page.locator(".btn-agregar").first().click();
  await page.locator("#pedido-mesa").fill("3");
  await page.locator("#pedido-cliente").fill("Cliente Ana");
  await page.locator("#form-pedido button[type=submit]").click();

  await expect(page.locator("#pedido-feedback")).toContainText("Pedido #");
  expect(envioPedidoGraphql).toBe(true);
});
