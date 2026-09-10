import { test, expect, visit, expectNoLoadFailure } from "./fixtures";

/**
 * `/automations` — triggers and the scheduler. This install currently has zero
 * triggers, which makes the empty state the thing under test: a route that
 * renders a blank region when it has no rows is the exact regression the
 * rebuild is most likely to introduce, and it is invisible to a spec that only
 * checks the populated case.
 */

interface Trigger {
  id: string;
  name: string;
}

test("triggers are listed, or an empty state explains their absence", async ({
  page,
  api,
  failedCalls,
}) => {
  const triggers = await api.get<Trigger[]>("/api/v1/triggers");

  await visit(page, "/automations");
  await expectNoLoadFailure(page);

  if (triggers.length > 0) {
    for (const trigger of triggers.slice(0, 5)) {
      await expect(
        page.getByText(trigger.name, { exact: false }).first(),
      ).toBeVisible();
    }
  } else {
    // Not a placeholder check: the route must say something, not render a void.
    const main = page.locator("main");
    const words = (await main.innerText()).trim();
    expect(
      words.length,
      "no triggers exist and the route rendered nothing to explain that",
    ).toBeGreaterThan(40);
  }

  expect(failedCalls).toEqual([]);
});

test("the scheduler reports its status", async ({ page, api }) => {
  const status = await api.get<{ running: boolean }>("/api/v1/scheduler/status");
  expect(typeof status.running).toBe("boolean");

  await visit(page, "/automations");
  await expect(page.locator("h1")).toHaveCount(1);
});
