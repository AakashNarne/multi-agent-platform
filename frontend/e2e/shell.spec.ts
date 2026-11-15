import { test, expect, visit, expectNoLoadFailure } from "./fixtures";

/**
 * The chrome that wraps every route: navigation, and the fact that each
 * destination actually resolves. Asserted by accessible name, so a rebuild is
 * free to change what the navigation looks like but not what it can reach.
 */

/*
 * Names are anchored at the START only. A nav entry that carries a live count
 * has that count in its accessible name — "Agents 2" — and that is correct:
 * the number is content the operator reads, not decoration, so hiding it from
 * assistive tech to satisfy an anchored regex would make the app worse to pass
 * a test. What must hold is that the entry is found by its label.
 */
const DESTINATIONS = [
  { name: /^overview\b/i, path: "/" },
  { name: /^agents\b/i, path: "/agents" },
  { name: /^library\b/i, path: "/library" },
  { name: /^tools\b/i, path: "/tools" },
  { name: /^workflows\b/i, path: "/workflows" },
  { name: /^runs\b/i, path: "/runs" },
  { name: /^insights\b/i, path: "/insights" },
  { name: /^schedules\b/i, path: "/schedules" },
] as const;

test("appearance defaults dark, offers overrides, and follows system when requested", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await visit(page, "/");

  const root = page.locator("html");
  const appearance = page.getByRole("combobox", { name: /appearance/i });
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(appearance).toHaveValue("dark");

  await appearance.selectOption("light");
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("agent-platform-theme-mode"))).toBe("light");

  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "light");
  await appearance.selectOption("system");
  await expect(root).toHaveAttribute("data-theme", "light");

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("agent-platform-theme-mode"))).toBe("system");
});

test("every primary destination is reachable from the navigation", async ({
  page,
}) => {
  await visit(page, "/");

  // Scoped to the navigation landmark, not the whole page. A destination may
  // legitimately be linked from body content too — Overview links out to Tools
  // and Library — so a page-wide count of 1 asserts that cross-linking does
  // NOT happen, which is the opposite of the findability this suite guards.
  const nav = page.getByRole("navigation", { name: /primary/i });

  for (const dest of DESTINATIONS) {
    const link = nav.getByRole("link", { name: dest.name });
    await expect(
      link,
      `primary navigation is missing a link to ${dest.path}`,
    ).toHaveCount(1);
    await expect(link).toHaveAttribute("href", dest.path);
  }
});

test("each route renders its own document without a data failure", async ({
  page,
  failedCalls,
}) => {
  // Triples the timeout. This is the only spec that visits every route, and
  // against `next dev` each first visit pays for an on-demand compile — so it
  // is legitimately several times slower than any other test here, and it
  // failed intermittently under full-suite concurrency for that reason alone.
  test.slow();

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

/**
 * Findability, which is the whole point of the new IA: someone searching for
 * what they want to DO should reach the right screen without knowing what we
 * named it. "cron" appears in no label — only in Schedules' keywords.
 */
test("the finder reaches a screen by a word that is not its name", async ({
  page,
}) => {
  await visit(page, "/");
  await page.getByRole("button", { name: /find anything/i }).click();

  const search = page.getByRole("textbox", { name: /search/i });
  await search.fill("cron");
  await page.getByRole("button", { name: /schedules/i }).first().click();

  await expect(page).toHaveURL(/\/schedules$/);
});

/** And by the name of a record the backend actually holds. */
test("the finder reaches a configured agent by name", async ({ page, api }) => {
  const agents = await api.get<{ name: string }[]>("/api/v1/agents");
  test.skip(agents.length === 0, "install has no agents to search for");
  const agent = agents[0];
  if (agent === undefined) return;

  await visit(page, "/");
  await page.getByRole("button", { name: /find anything/i }).click();
  await page.getByRole("textbox", { name: /search/i }).fill(agent.name);

  await expect(
    page.getByRole("button", { name: new RegExp(agent.name, "i") }).first(),
  ).toBeVisible();
});
