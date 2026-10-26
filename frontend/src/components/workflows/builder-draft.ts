import type { WorkflowRunState } from "@/lib/workflows/run-state";
import {
  flowToDef,
  type AgentNode,
  type ConditionEdge,
  type NodeFormState,
} from "@/lib/workflows/translate";
import type { AgentRead } from "@/lib/api/types";

/** The first free `n<i>` id. */
export function nextNodeId(nodes: AgentNode[]): string {
  let i = 1;
  const taken = new Set(nodes.map((n) => n.id));
  while (taken.has(`n${i}`)) i += 1;
  return `n${i}`;
}

export function previewOf(output: string | undefined): string | undefined {
  if (output === undefined) return undefined;
  const flat = output.replace(/\s+/g, " ").trim();
  return flat.length > 80 ? `${flat.slice(0, 80)}…` : flat;
}

/**
 * Canonical string form of everything the Save button persists — name,
 * description, and the definition (which includes node positions).
 * Compared against the last-saved snapshot to drive the dirty indicator.
 */
export function serializeDraft(
  name: string,
  description: string,
  nodes: AgentNode[],
  edges: ConditionEdge[],
  nodeForms: Record<string, NodeFormState>,
): string {
  return JSON.stringify({
    name: name.trim(),
    description,
    def: flowToDef(nodes, edges, nodeForms),
  });
}

/**
 * Validate a draft before saving: every node must have an agent, and no two
 * nodes may share a saved Step ID (edges resolve by that id, so a collision
 * would make them ambiguous — see translate.ts's resolveId). Returns the
 * first problem in words, or null.
 */
export function draftProblem(
  nodes: AgentNode[],
  nodeForms: Record<string, NodeFormState>,
): string | null {
  const seenNodeKeys = new Set<string>();
  for (const n of nodes) {
    const form = nodeForms[n.id];
    if (!form || !form.agentId) {
      return `Step ${n.id} has no agent. Pick one in the side panel.`;
    }
    if (seenNodeKeys.has(form.nodeKey)) {
      return `Step ID "${form.nodeKey}" is used by more than one step. Rename one to save.`;
    }
    seenNodeKeys.add(form.nodeKey);
  }
  return null;
}

/** Parse the advanced composer's JSON into run inputs, or say what's wrong. */
export function parseRunInputs(
  json: string,
): { inputs: Record<string, unknown> } | { error: string } {
  try {
    const parsed = JSON.parse(json || "{}") as unknown;
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return { error: "Run inputs must be a JSON object." };
    }
    return { inputs: parsed as Record<string, unknown> };
  } catch (e) {
    return { error: `Not valid JSON: ${(e as Error).message}` };
  }
}

/** The canvas's nodes with their display-only data: selection, live run
 * status and output, and the bound agent's id and tool count. */
export function decorateNodes(
  nodes: AgentNode[],
  nodeForms: Record<string, NodeFormState>,
  agentById: ReadonlyMap<string, AgentRead>,
  selectedNode: string | null,
  runState: WorkflowRunState,
): AgentNode[] {
  return nodes.map((n) => {
    const form = nodeForms[n.id];
    const agent =
      form?.agentId !== undefined && form.agentId !== null
        ? agentById.get(form.agentId)
        : undefined;
    return {
      ...n,
      data: {
        ...n.data,
        selected: n.id === selectedNode,
        status: runState.nodeStatuses[n.data.nodeKey] ?? n.data.status,
        outputPreview: previewOf(runState.nodeOutputs[n.data.nodeKey]),
        agentId: agent?.id ?? null,
        toolCount: agent?.tools.length ?? null,
      },
    };
  });
}

/** Conditional links get their own class and label padding. */
export function decorateEdges(
  edges: ConditionEdge[],
  conditionalClass: string | undefined,
): ConditionEdge[] {
  return edges.map((e) =>
    typeof e.data?.condition === "string" && e.data.condition !== ""
      ? { ...e, className: conditionalClass, labelBgPadding: [6, 3], labelBgBorderRadius: 2 }
      : e,
  );
}
