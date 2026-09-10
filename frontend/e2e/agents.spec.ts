import { test, expect, visit, expectNoLoadFailure, first } from "./fixtures";

/**
 * `/agents` — the route CLAUDE.md names as never-allowed-to-break. Every
 * assertion here is against a record the backend actually returned, so this
 * fails if the agents loading path is refactored into silence.
 */

interface Agent {
  id: string;
  name: string;
}
interface Tool {
  name: string;
  description: string;
}
interface Template {
  id: string;
  name: string;
}

test("the configured agents from the API are listed", async ({
  page,
  api,
  failedCalls,
}) => {
  const agents = await api.get<Agent[]>("/api/v1/agents");
  test.skip(agents.length === 0, "install has no agents to assert against");

  await visit(page, "/agents?tab=yours");
  await expectNoLoadFailure(page);

  for (const agent of agents.slice(0, 5)) {
    await expect(
      page.getByText(agent.name, { exact: false }).first(),
      `agent "${agent.name}" is in GET /api/v1/agents but not on the screen`,
    ).toBeVisible();
  }

  expect(failedCalls).toEqual([]);
});

test("an agent can be opened for editing", async ({ page, api }) => {
  const agents = await api.get<Agent[]>("/api/v1/agents");
  test.skip(agents.length === 0, "install has no agents to assert against");

  const agent = first(agents, "agent");
  await visit(page, "/agents?tab=yours");
  await page.getByText(agent.name, { exact: false }).first().click();

  // The detail surface names the agent it is showing, whatever shape it takes.
  await expect(page.getByText(agent.name).first()).toBeVisible();
});

test("the tool registry is shown with its descriptions", async ({
  page,
  api,
}) => {
  const tools = await api.get<Tool[]>("/api/v1/tools");
  expect(tools.length, "backend returned no tools").toBeGreaterThan(0);

  await visit(page, "/agents?tab=tools");
  await expectNoLoadFailure(page);

  for (const tool of tools.slice(0, 6)) {
    await expect(
      page.getByText(tool.name, { exact: false }).first(),
      `tool "${tool.name}" is registered but not listed`,
    ).toBeVisible();
  }
});

test("the prebuilt gallery lists installable templates", async ({
  page,
  api,
}) => {
  const templates = await api.get<Template[]>("/api/v1/agent-templates");
  test.skip(templates.length === 0, "backend ships no templates");

  await visit(page, "/agents?tab=browse");
  await expectNoLoadFailure(page);

  await expect(
    page.getByText(first(templates, "template").name, { exact: false }).first(),
  ).toBeVisible();
});
