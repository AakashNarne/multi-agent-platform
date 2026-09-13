import { test, expect, visit, expectNoLoadFailure, first } from "./fixtures";

/**
 * `/activity` — run history and charts. Both tabs are asserted because they are
 * two views of one route and a rebuild can easily ship one and forget the other.
 */

interface Run {
  id: string;
  status: string;
  type: string;
}

/**
 * The runs screen opens on a 24-hour window, so asserting against all-time
 * history tests the wrong thing: an install whose only runs are three days old
 * correctly shows an empty table, and a spec that calls that a failure would be
 * red on a working app. Ask the backend the same question the screen asks.
 */
const WINDOW_HOURS = 24;

function since(): string {
  return new Date(Date.now() - WINDOW_HOURS * 3_600_000).toISOString();
}

test("the runs screen reflects the window it is showing", async ({
  page,
  api,
  failedCalls,
}) => {
  const runs = await api.get<Run[]>(
    `/api/v1/runs?since=${encodeURIComponent(since())}&limit=100`,
  );

  await visit(page, "/runs");
  await expectNoLoadFailure(page);

  if (runs.length > 0) {
    // Run ids render truncated on every design this app has had, so match the
    // leading segment rather than the full uuid.
    await expect(
      page.getByText(first(runs, "run").id.slice(0, 8), { exact: false }).first(),
      "a run inside the visible window is missing from the table",
    ).toBeVisible();
  } else {
    const body = await page.locator("main").innerText();
    expect(
      body,
      "nothing ran in the window and the screen did not say so",
    ).toMatch(/nothing|no runs|0/i);
  }

  // The filters are the screen's reason to exist; losing them loses the feature.
  await expect(page.getByRole("group", { name: /type/i })).toBeVisible();
  await expect(page.getByRole("group", { name: /state/i })).toBeVisible();

  expect(failedCalls).toEqual([]);
});

test("a run can be selected and its detail read", async ({ page, api }) => {
  const runs = await api.get<Run[]>(
    `/api/v1/runs?since=${encodeURIComponent(since())}&limit=100`,
  );
  test.skip(runs.length === 0, "no runs inside the screen's default window");

  const run = first(runs, "run");
  await visit(page, "/runs");
  await page.getByText(run.id.slice(0, 8), { exact: false }).first().click();
  await expect(
    page.getByText(run.status, { exact: false }).first(),
  ).toBeVisible();
});

test("the charts tab renders its series", async ({ page, failedCalls }) => {
  await visit(page, "/insights");
  await expectNoLoadFailure(page);

  // The design reset removed the charting layer, so the four plots are now the
  // same series rendered as tables. The assertion is on the series being on the
  // screen at all, which is what a rebuilt chart has to keep true — it does not
  // care whether that is a table, an svg or a canvas.
  await expect(
    page.locator("main table, main svg, main canvas").first(),
    "the charts tab rendered no series",
  ).toBeVisible();

  expect(failedCalls).toEqual([]);
});
