import {
  MarkerType,
  type Edge,
  type Node,
  type XYPosition,
} from "@xyflow/react";

import type {
  AgentRead,
  WorkflowDefinition,
  WorkflowEdgeShape,
  WorkflowNodeShape,
} from "@/lib/api/types";
import type { AgentNodeData } from "@/components/workflows/agent-node";

// A step frame is 220px wide (`agent-node.tsx`), so the column pitch has to
// clear it or freshly-laid-out nodes touch edge to edge.
const DEFAULT_GRID_X = 260;
const DEFAULT_GRID_Y = 140;

export type AgentNode = Node<AgentNodeData, "agentNode">;
export type ConditionEdgeData = { condition: string | null };
export type ConditionEdge = Edge<ConditionEdgeData>;

interface ToFlowOptions {
  agents: AgentRead[];
  /**
   * Optional layout per node id from localStorage — a crash-safety fallback
   * for drags that were never saved. Positions saved with the workflow
   * (`node.position` in the definition) take precedence.
   */
  positions?: Record<string, XYPosition>;
}

/**
 * Translate the backend WorkflowDefinition into React Flow nodes + edges.
 * Missing layout positions fall back to a grid so a freshly-loaded workflow
 * is at least laid out predictably instead of stacked at (0,0).
 */
export function defToFlow(
  def: WorkflowDefinition,
  { agents, positions = {} }: ToFlowOptions,
): { nodes: AgentNode[]; edges: ConditionEdge[] } {
  const agentById = new Map(agents.map((a) => [a.id, a]));

  const nodes: AgentNode[] = def.nodes.map((n, i) => {
    const agent = agentById.get(n.agent_id);
    const fallbackPos: XYPosition = {
      x: (i % 3) * DEFAULT_GRID_X + 40,
      y: Math.floor(i / 3) * DEFAULT_GRID_Y + 40,
    };
    const inputTpl = n.input ?? "";
    return {
      id: n.id,
      type: "agentNode",
      position: n.position ?? positions[n.id] ?? fallbackPos,
      data: {
        nodeKey: n.id,
        agentName: agent?.name ?? `(missing: ${n.agent_id.slice(0, 8)}…)`,
        inputPreview:
          inputTpl.length > 60 ? `${inputTpl.slice(0, 60)}…` : inputTpl,
        status: "idle",
        bound: agent !== undefined,
      },
    };
  });

  const edges: ConditionEdge[] = def.edges.map((e, i) => ({
    id: `e_${i}_${e.source}_${e.target}`,
    source: e.source,
    target: e.target,
    type: "smoothstep",
    markerEnd: { type: MarkerType.ArrowClosed },
    label: e.condition ?? undefined,
    labelStyle: { fill: "hsl(var(--text-muted))", fontSize: 10 },
    labelBgStyle: { fill: "hsl(var(--bg-wash))" },
    style: {
      stroke: e.condition ? "hsl(var(--accent))" : "hsl(var(--text-muted))",
      strokeWidth: 1.5,
    },
    data: { condition: e.condition ?? null },
  }));

  return { nodes, edges };
}

interface NodeFormState {
  nodeKey: string;
  agentId: string | null;
  input: string;
}

/**
 * Translate React Flow state back into the backend's `definition` shape.
 * Caller is responsible for any deeper validation (cycles, dangling refs)
 * — the backend's `WorkflowSpec.validate()` runs that at run-time.
 */
export function flowToDef(
  nodes: AgentNode[],
  edges: ConditionEdge[],
  nodeForms: Record<string, NodeFormState>,
): WorkflowDefinition {
  const backendNodes: WorkflowNodeShape[] = nodes.map((n) => {
    const form = nodeForms[n.id];
    const agentId = form?.agentId ?? findAgentIdFromName(n.data.agentName);
    return {
      id: form?.nodeKey ?? n.id,
      agent_id: agentId ?? "",
      input: form?.input ?? "",
      position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
    };
  });

  // Edges are keyed by React Flow's internal node id, which never changes —
  // but the inspector lets a user rename a node's saved id (`nodeKey`)
  // independently of that. Resolve through nodeForms so a renamed node's
  // edges still point at the id it was actually saved under.
  const resolveId = (rfNodeId: string): string =>
    nodeForms[rfNodeId]?.nodeKey ?? rfNodeId;

  const backendEdges: WorkflowEdgeShape[] = edges.map((e) => ({
    source: resolveId(e.source),
    target: resolveId(e.target),
    condition: e.data?.condition ?? null,
  }));

  return { nodes: backendNodes, edges: backendEdges };
}

function findAgentIdFromName(_displayName: string): string | null {
  // Used only as a last-ditch fallback — the form state always carries the
  // canonical agent id. Returning null forces the caller to error on save.
  return null;
}

export type { NodeFormState };
