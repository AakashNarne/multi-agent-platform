/**
 * The data shape a workflow step carries on the canvas.
 *
 * Extracted from the React Flow node component that used to own it, because
 * `translate.ts` and `run-state.ts` — the two pieces of workflow logic that must
 * survive any presentation rewrite — both depend on these types. A logic module
 * that imports its types from a `.tsx` view component is a module that cannot
 * outlive that component.
 */

export type NodeRunStatus =
  | "idle"
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "skipped";

export interface AgentNodeData {
  /** The node id used in the backend Workflow definition (NOT React Flow's id, though we keep them equal). */
  nodeKey: string;
  /** Pretty display name — agent's name. Fallback to "unset" when no agent is bound yet. */
  agentName: string;
  /** Snippet of the input template — first 60 chars. */
  inputPreview: string;
  /** Driven by the live run event stream. Defaults to "idle" outside a run. */
  status: NodeRunStatus;
  /** Short preview of the node's output from the latest run, if any. */
  outputPreview?: string;
  /** Whether this node is currently selected in the editor (drives accent ring). */
  selected?: boolean;
  /** Whether the agent reference is bound to a real agent. */
  bound: boolean;
  /** Allow record-style indexing so React Flow's `Node<TData>` generic accepts us. */
  [key: string]: unknown;
}
