import { test, expect, visit, expectNoLoadFailure } from "./fixtures";

/**
 * `/` — the screen a new owner lands on. Its job is to say what this install is
 * doing and give one obvious next action, so both are asserted.
 */

interface Agent {
  id: string;
  name: string;
}

test("home reports the install and offers a primary action", async ({
  page,
  api,
  failedCalls,
}) => {
  const agents = await api.get<Agent[]>("/api/v1/agents");

  await visit(page, "/");
  await expectNoLoadFailure(page);

  await expect(page.locator("h1")).toHaveCount(1);

  // One affordance that starts the main job. Asserted as button-or-link because
  // which of the two it is, is a design decision, not a functional one.
  const primary = page
    .getByRole("link", { name: /agent/i })
    .or(page.getByRole("button", { name: /agent/i }))
    .first();
  await expect(
    primary,
    "home offers nothing that starts agent creation",
  ).toBeVisible();

  // The screen reports on real state rather than a static template.
  const body = await page.locator("main").innerText();
  expect(body.length, "home rendered almost nothing").toBeGreaterThan(100);

  if (agents.length > 0) {
    expect(body).toMatch(/\d/);
  }

  expect(failedCalls).toEqual([]);
});
