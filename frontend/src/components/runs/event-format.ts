import type { RunEvent } from "@/lib/api/types";

export function eventTypeColor(type: string): string {
  if (type.endsWith(".failed")) return "text-destructive shrink-0";
  if (type.endsWith(".skipped")) return "text-muted shrink-0";
  return "text-accent-text shrink-0";
}

/**
 * Turns a raw run event into a decision-log line: what happened and, where
 * the backend supplies it (node skip/failure), why — rather than a JSON dump
 * the user has to parse themselves.
 */
export function describeEvent(e: RunEvent): string {
  const p = e.payload ?? {};
  const nodeId = typeof p.node_id === "string" ? p.node_id : null;
  switch (e.type) {
    case "workflow.node.started":
      return nodeId
        ? `node '${nodeId}' started${typeof p.input === "string" ? ` — input: ${p.input.slice(0, 100)}` : ""}`
        : "node started";
    case "workflow.node.completed":
      return nodeId ? `node '${nodeId}' completed` : "node completed";
    case "workflow.node.skipped":
      return nodeId
        ? `node '${nodeId}' skipped — ${typeof p.reason === "string" ? p.reason : "condition not met"}`
        : "node skipped";
    case "workflow.node.failed":
      return nodeId
        ? `node '${nodeId}' failed — ${typeof p.error === "string" ? p.error : "unknown error"}`
        : "node failed";
    default:
      return JSON.stringify(p).slice(0, 180);
  }
}
