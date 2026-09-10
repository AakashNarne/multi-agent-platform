import { test as base, expect, type Page } from "@playwright/test";

/**
 * Shared fixtures for the smoke suite.
 *
 * Two jobs. `api` reads the backend directly so a spec can assert that a real
 * record reached the screen rather than that some element exists. `page` is
 * wrapped so that every navigation in every spec is watched for the failure
 * mode this app actually has: a route that renders its frame perfectly while
 * its data call 4xx/5xxs, which looks fine in a screenshot and is completely
 * broken to the operator.
 */

const API = process.env.E2E_API_URL ?? "http://localhost:8000";

export interface Api {
  get<T>(path: string): Promise<T>;
}

/** Requests the UI made that came back an error, collected per test. */
export interface FailedCall {
  url: string;
  status: number;
}

export const test = base.extend<{ api: Api; failedCalls: FailedCall[] }>({
  api: async ({}, use) => {
    await use({
      async get<T>(path: string): Promise<T> {
        const res = await fetch(`${API}${path}`);
        if (!res.ok) {
          throw new Error(
            `backend ${path} returned ${res.status}. Is uvicorn running on ${API}? ` +
              `The smoke suite asserts against real data and cannot run without it.`,
          );
        }
        return (await res.json()) as T;
      },
    });
  },

  failedCalls: async ({ page }, use) => {
    const failures: FailedCall[] = [];
    page.on("response", (res) => {
      if (res.url().includes("/api/v1/") && res.status() >= 400) {
        failures.push({ url: res.url(), status: res.status() });
      }
    });
    await use(failures);
  },
});

export { expect };

/**
 * Navigate and settle.
 *
 * NOT `networkidle`. This app never reaches network idle by design: React Query
 * polls run and health state on an interval and the run-events WebSocket stays
 * open, so waiting for quiet waits forever. Settling is instead left to the
 * auto-retrying assertions in the specs, which is what they are for — the only
 * thing waited on here is that the shell has mounted and put a route heading up,
 * which is the earliest point at which any content assertion is meaningful.
 */
export async function visit(page: Page, path: string): Promise<void> {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  // Not `h1` — /workflows/[id] is the one route with no route header, because
  // React Flow needs the whole viewport. `main` is the contract every route keeps.
  await page.locator("main").first().waitFor({ state: "attached" });
}

/**
 * The app's characteristic failure string. It appears whenever a fetch to the
 * backend throws rather than returning an error status — most often because the
 * backend is mid-restart. Any spec seeing it is testing nothing.
 */
export async function expectNoLoadFailure(page: Page): Promise<void> {
  await expect(page.getByText(/failed to (load|fetch)/i)).toHaveCount(0);
}

/**
 * The first element, or a failure that says which query came back empty.
 *
 * `tsconfig` runs with `noUncheckedIndexedAccess`, so `rows[0]` is
 * `T | undefined` and a spec cannot use it without narrowing. `test.skip()`
 * guards the runtime case but is invisible to the compiler, and reaching for a
 * non-null assertion to silence that turns "the backend returned nothing" into
 * an unreadable `undefined` deref at the point of use.
 */
export function first<T>(rows: readonly T[], what: string): T {
  const row = rows[0];
  if (row === undefined) {
    throw new Error(`expected at least one ${what}, backend returned none`);
  }
  return row;
}
