import { defineConfig, devices } from "@playwright/test";

/**
 * Smoke coverage for the in-product UI.
 *
 * These specs exist as the regression net for the UI rebuild: every screen is
 * being replaced, so the suite deliberately asserts on FUNCTION rather than on
 * markup. It never selects by class name, DOM position, or test id — it fetches
 * the real record from the backend and asserts that record is on the screen.
 * A rebuild that keeps the functionality keeps these green; a rebuild that
 * quietly drops a list, a tab, or a data binding turns one red.
 *
 * Requires the backend at :8000 and a dev server at :3000. The dev server is
 * started here if one is not already running; the backend is not, because it
 * owns Postgres/Redis connections and starting it per test run would be worse
 * than failing loudly when it is down (see e2e/fixtures.ts).
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  /*
   * Two workers, not one per core. These specs run against `next dev`, which
   * compiles each route on first request; five browser contexts asking for five
   * uncompiled routes at once starves the compiler and every assertion times out
   * on a server that is merely busy. Two keeps it honest without making the
   * suite serial.
   */
  workers: 2,
  reporter: process.env.CI ? "github" : "list",
  timeout: 60_000,
  expect: { timeout: 20_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
