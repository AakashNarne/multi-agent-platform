import { AgentNode } from "./agent-node";

/** React Flow's node registry for the builder canvas. Module-level so the
 * object is stable across renders, as React Flow requires. */
export const nodeTypes = {
  agentNode: AgentNode,
} as const;
