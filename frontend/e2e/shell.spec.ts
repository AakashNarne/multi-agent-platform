import { test, expect, visit, expectNoLoadFailure } from "./fixtures";

/**
 * The chrome that wraps every route: navigation, and the fact that each
 * destination actually resolves. Asserted by accessible name, so a rebuild is
 * free to change what the navigation looks like but not what it can reach.
 */

const DESTINATIONS = [
  { name: /^home$/i, path: "/" },
  { name: /^agents$/i, path: "/agents" },
  { name: /^workflows$/i, path: "/workflows" },
  { name: /^activity$/i, path: "/activity" },
  { name: /^automations$/i, path: "/automations" },
] as const;

test("every primary destination is reachable from the navigation", async ({
  page,
}) => {
  await visit(page, "/");

  for (const dest of DESTINATIONS) {
    const link = page.getByRole("link", { name: dest.name });
    await expect(
      link,
      `navigation is missing a link to ${dest.path}`,
    ).toHaveCount(1);
    await expect(link).toHaveAttribute("href", dest.path);
  }
});

test("each route renders its own document without a data failure", async ({
  page,
  failedCalls,
}) => {
  for (const dest of DESTINATIONS) {
    await visit(page, dest.path);
    await expect(page.locator("h1")).toHaveCount(1);
    await expectNoLoadFailure(page);
  }

  expect(
    failedCalls,
    `backend calls failed while walking the routes: ${JSON.stringify(failedCalls)}`,
  ).toEqual([]);
});
