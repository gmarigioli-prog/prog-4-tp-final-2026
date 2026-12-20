import { defineConfig } from "@playwright/test";

const puerto = Number(process.env.APP_PORT || 8081);
const urlBase = `http://127.0.0.1:${puerto}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: urlBase,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `docker compose run --rm --service-ports --name origen_app_e2e -e NODE_ENV=test -e APP_PORT=${puerto} app`,
    url: `${urlBase}/api/salud`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      ...process.env,
      APP_PORT: String(puerto),
    },
  },
});
