import type { NodeRunStatus } from "@/lib/workflows/node-data";
import { detectProviderError } from "@/components/workflows/provider-error";
import type { RunEvent } from "@/lib/api/types";

/**
 * Everything the builder needs to render a run, derived purely from the
 * accumulated WebSocket event list. The stream replays `run.snapshot` (and
 * message history) on connect, so reconnecting to a finished run — or
 * refreshing mid-run — still reconstructs the full picture.
 */
export interface WorkflowRunState {
  runStatus:
    | "idle"
    | "pending"
    | "running"
    | "completed"
    | "completed_with_errors"
    | "failed";
  nodeStatuses: Record<string, NodeRunStatus>;
  /** Per-node output text, streamed in as each node completes. */
  nodeOutputs: Record<string, string>;
  /** Why a node was skipped (backend decision log). */
  skipReasons: Record<string, string>;
  nodeErrors: Record<string, string>;
  /** The final outputs map from run.completed — the workflow's "answer". */
  finalOutputs: Record<string, string>;
  runError: string | null;
}

function emptyState(): WorkflowRunState {
  return {
    runStatus: "idle",
    nodeStatuses: {},
    nodeOutputs: {},
    skipReasons: {},
    nodeErrors: {},
    finalOutputs: {},
    runError: null,
  };
}

function asString(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}

function asStringMap(v: unknown): Record<string, string> | null {
  if (v === null || typeof v !== "object" || Array.isArray(v)) return null;
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    if (typeof val === "string") out[k] = val;
  }
  return out;
}

/** Hydrate terminal state from the run.snapshot replay (a RunRead dump). */
function applySnapshot(
  state: WorkflowRunState,
  payload: Record<string, unknown>,
): void {
  const status = asString(payload.status);
  if (status === "completed" || status === "failed") {
    state.runStatus = status;
  } else if (status === "running" || status === "pending") {
    state.runStatus = status;
  }
  const output = payload.output;
  if (output !== null && typeof output === "object" && !Array.isArray(output)) {
    const o = output as Record<string, unknown>;
    const outputs = asStringMap(o.outputs);
    if (outputs) {
      state.finalOutputs = outputs;
      for (const [nodeId, text] of Object.entries(outputs)) {
        state.nodeOutputs[nodeId] = text;
        state.nodeStatuses[nodeId] = "completed";
      }
    }
    for (const key of ["skipped", "failed"] as const) {
      const arr = o[key];
      if (Array.isArray(arr)) {
        for (const id of arr) {
          if (typeof id === "string")
            state.nodeStatuses[id] = key === "skipped" ? "skipped" : "failed";
        }
      }
    }
  }
  const error = asString(payload.error);
  if (error) state.runError = error;
}

/**
 * Fill in node statuses from a terminal event's summary. A fast run can finish
 * before the socket subscribes, and pub/sub drops the per-node events sent
 * before that; the terminal event's outputs/skipped/failed lists still name
 * every node. A node that already has its own terminal status keeps it.
 */
function settleFromSummary(
  state: WorkflowRunState,
  payload: Record<string, unknown>,
): void {
  const isTerminal = (s: NodeRunStatus | undefined): boolean =>
    s === "completed" || s === "failed" || s === "skipped";
  const outputs = asStringMap(payload.outputs) ?? {};
  for (const [nodeId, text] of Object.entries(outputs)) {
    if (!isTerminal(state.nodeStatuses[nodeId])) state.nodeStatuses[nodeId] = "completed";
    state.nodeOutputs[nodeId] ??= text;
  }
  for (const key of ["skipped", "failed"] as const) {
    const ids = payload[key];
    if (!Array.isArray(ids)) continue;
    for (const id of ids) {
      if (typeof id === "string" && !isTerminal(state.nodeStatuses[id])) {
        state.nodeStatuses[id] = key;
      }
    }
  }
}

export function deriveRunState(events: RunEvent[]): WorkflowRunState {
  const state = emptyState();
  for (const e of events) {
    const p = e.payload ?? {};
    const nodeId = asString(p.node_id);
    switch (e.type) {
      case "run.snapshot":
        applySnapshot(state, p);
        break;
      case "run.started":
        state.runStatus = "running";
        break;
      case "workflow.node.started":
        if (nodeId) state.nodeStatuses[nodeId] = "running";
        break;
      case "workflow.node.completed":
        if (nodeId) {
          state.nodeStatuses[nodeId] = "completed";
          const out = asString(p.output);
          if (out !== null) state.nodeOutputs[nodeId] = out;
        }
        break;
      case "workflow.node.skipped":
        if (nodeId) {
          state.nodeStatuses[nodeId] = "skipped";
          state.skipReasons[nodeId] = asString(p.reason) ?? "condition not met";
        }
        break;
      case "workflow.node.failed":
        if (nodeId) {
          state.nodeStatuses[nodeId] = "failed";
          state.nodeErrors[nodeId] = asString(p.error) ?? "unknown error";
        }
        break;
      case "run.completed": {
        state.runStatus = "completed";
        const outputs = asStringMap(p.outputs);
        if (outputs) state.finalOutputs = outputs;
        settleFromSummary(state, p);
        break;
      }
      case "run.failed": {
        state.runStatus = "failed";
        state.runError = asString(p.error);
        const outputs = asStringMap(p.outputs);
        if (outputs) state.finalOutputs = outputs;
        settleFromSummary(state, p);
        break;
      }
      default:
        break;
    }
  }

  // A provider/model error is swallowed by the agent runtime into the node's
  // OUTPUT text, so the backend reports the node — and the run — as
  // "completed". Detect those from the output shape and reclassify them as
  // failed, moving the text into nodeErrors so the UI renders it as an error
  // rather than a normal answer. This is the only signal the frontend has for
  // that failure mode (see provider-error.ts).
  const outputSources: Record<string, string> = {
    ...state.nodeOutputs,
    ...state.finalOutputs,
  };
  for (const [nodeId, text] of Object.entries(outputSources)) {
    if (state.nodeStatuses[nodeId] === "failed") continue;
    if (detectProviderError(text) !== null) {
      state.nodeStatuses[nodeId] = "failed";
      state.nodeErrors[nodeId] = text;
      delete state.nodeOutputs[nodeId];
      delete state.finalOutputs[nodeId];
    }
  }

  // Aggregate: a run the backend marked "completed" is only truly clean when no
  // node failed (including the reclassified provider errors above). Any failure
  // downgrades the status so the pill can't claim success while a node errored.
  // An in-progress run wins over any node's terminal state, so this only
  // applies once the run itself has reached "completed".
  if (state.runStatus === "completed") {
    const anyFailed = Object.values(state.nodeStatuses).some(
      (s) => s === "failed",
    );
    if (anyFailed) state.runStatus = "completed_with_errors";
  }

  return state;
}
