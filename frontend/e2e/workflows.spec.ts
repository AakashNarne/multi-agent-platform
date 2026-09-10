import { test, expect, visit, expectNoLoadFailure } from "./fixtures";

/**
 * `/workflows` and the builder. The builder assertion is the important one: it
 * checks that the backend's WorkflowDefinition still translates into the right
 * number of canvas nodes, which is the correctness that lib/workflows/translate.ts
 * owns and that a presentation rewrite is most likely to break silently.
 */

interface Workflow {
  id: string;
  name: string;
  definition: { nodes: Array<{ id: string }>; edges: Array<unknown> };
}

test("configured workflows are listed", async ({ page, api, failedCalls }) => {
  const workflows = await api.get<Workflow[]>("/api/v1/workflows");
  test.skip(workflows.length === 0, "install has no workflows");

  await visit(page, "/workflows");
  await expectNoLoadFailure(page);

  for (const wf of workflows.slice(0, 5)) {
    await expect(
      page.getByText(wf.name, { exact: false }).first(),
      `workflow "${wf.name}" is in the API but not on the screen`,
    ).toBeVisible();
  }

  expect(failedCalls).toEqual([]);
});

test("the builder renders one canvas node per definition node", async ({
  page,
  api,
}) => {
  const workflows = await api.get<Workflow[]>("/api/v1/workflows");
  const wf = workflows.find((w) => w.definition.nodes.length > 0);
  test.skip(wf === undefined, "no workflow with nodes to open");
  if (wf === undefined) return;

  await visit(page, `/workflows/${wf.id}`);
  await expectNoLoadFailure(page);

  // React Flow marks every node it has mounted, regardless of how the node is styled.
  await expect(page.locator(".react-flow__node")).toHaveCount(
    wf.definition.nodes.length,
  );
});
