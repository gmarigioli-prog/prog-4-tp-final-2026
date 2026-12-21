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

test("el panel consulta y actualiza la cola mediante GraphQL", async ({
  page,
}) => {
  const llamadasRest: string[] = [];
  page.on("request", (solicitud) => {
    if (solicitud.url().includes("/api/pedidos")) {
      llamadasRest.push(solicitud.url());
    }
  });
  const respuestaCola = page.waitForResponse(
    (respuesta) =>
      respuesta.url().endsWith("/graphql") &&
      (respuesta.request().postData() ?? "").includes("pedidos"),
  );

  await page.goto("/admin.html");
  await page.locator("#login-usuario").fill("admin");
  await page.locator("#login-password").fill("admin");
  await page.locator("#form-login button[type=submit]").click();

  const respuesta = await respuestaCola;
  expect(respuesta.status()).toBe(200);
  expect((await respuesta.json()).errors).toBeUndefined();
  expect(llamadasRest).toEqual([]);

  const idPedido = await page.evaluate(async () => {
    const cookieCsrf = document.cookie
      .split(";")
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith("csrf="));
    if (!cookieCsrf) throw new Error("Falta la cookie CSRF.");
    const csrf = decodeURIComponent(cookieCsrf.slice("csrf=".length));
    const enviar = async (query: string, variables?: Record<string, unknown>) => {
      const respuesta = await fetch("/graphql", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrf,
        },
        body: JSON.stringify({ query, variables }),
      });
      return respuesta.json();
    };
    const catalogo = await enviar(
      'query { productos(filtro: { texto: "Espresso Pocillo Colombia" }) { id } }',
    );
    const productoId = catalogo.data?.productos?.[0]?.id;
    if (catalogo.errors?.length || !productoId) {
      throw new Error("No se pudo obtener el producto de prueba.");
    }
    const pedido = await enviar(
      `mutation CrearPedido($mesa: String!, $cliente: String!, $items: [ItemPedidoInput!]!) {
        crearPedido(mesa: $mesa, cliente: $cliente, items: $items) { id }
      }`,
      {
        mesa: "20",
        cliente: `e2e-cola-${Date.now()}`,
        items: [{ productoId, cantidad: 1 }],
      },
    );
    const nuevoPedidoId = pedido.data?.crearPedido?.id;
    if (pedido.errors?.length || !nuevoPedidoId) {
      throw new Error("No se pudo crear el pedido de prueba.");
    }
    return String(nuevoPedidoId);
  });

  const colaActualizada = page.waitForResponse(
    (respuesta) =>
      respuesta.url().endsWith("/graphql") &&
      (respuesta.request().postData() ?? "").includes("pedidos"),
  );
  await page.locator("#btn-refrescar").click();
  expect((await colaActualizada).status()).toBe(200);

  const selectorEstado = page.locator(
    `#tabla-pedidos select[data-pedido="${idPedido}"]`,
  );
  await expect(selectorEstado).toBeVisible();
  const respuestaCambio = page.waitForResponse(
    (respuesta) =>
      respuesta.url().endsWith("/graphql") &&
      (respuesta.request().postData() ?? "").includes("cambiarEstadoPedido"),
  );
  await selectorEstado.selectOption("EN_PREPARACION");
  const cambio = await respuestaCambio;
  expect(cambio.status()).toBe(200);
  expect((await cambio.json()).errors).toBeUndefined();
  await expect(
    page
      .locator("#tabla-pedidos tr")
      .filter({ has: page.locator(`[data-pedido="${idPedido}"]`) })
      .locator(".badge"),
  ).toHaveText("En preparación");
  expect(llamadasRest).toEqual([]);
});
