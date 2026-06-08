"use client";

import * as React from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";

import { cn } from "@/lib/utils";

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
  /** Whether this node is currently selected in the editor (drives accent ring). */
  selected?: boolean;
  /** Whether the agent reference is bound to a real agent. */
  bound: boolean;
  /** Allow record-style indexing so React Flow's `Node<TData>` generic accepts us. */
  [key: string]: unknown;
}

const STATUS_LABEL: Record<NodeRunStatus, string> = {
  idle: "",
  pending: "pending",
  running: "running",
  completed: "completed",
  failed: "failed",
  skipped: "skipped",
};

const STATUS_DOT: Record<NodeRunStatus, string> = {
  idle: "bg-transparent",
  pending: "bg-muted",
  running: "bg-accent animate-pulse",
  completed: "bg-accent",
  failed: "bg-destructive",
  skipped: "bg-muted opacity-50",
};

const STATUS_BORDER: Record<NodeRunStatus, string> = {
  idle: "border-faint",
  pending: "border-faint",
  running: "border-accent",
  completed: "border-accent",
  failed: "border-destructive",
  skipped: "border-faint",
};

export function AgentNode({
  data,
}: NodeProps): React.ReactElement {
  const d = data as unknown as AgentNodeData;
  return (
    <div
      className={cn(
        "min-w-[180px] max-w-[240px] border bg-panel px-3 py-2 shadow-sm transition-colors",
        STATUS_BORDER[d.status],
        d.selected ? "ring-1 ring-ring" : null,
      )}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-2 !w-2 !bg-muted !border-faint"
      />

      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted truncate">
          {d.nodeKey}
        </span>
        {d.status !== "idle" ? (
          <span className="flex items-center gap-1 text-[10px] font-mono">
            <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT[d.status])} />
            <span className="text-muted">{STATUS_LABEL[d.status]}</span>
          </span>
        ) : null}
      </div>

      <div
        className={cn(
          "text-sm font-semibold truncate",
          d.bound ? "text-foreground" : "text-destructive",
        )}
        title={d.agentName}
      >
        {d.agentName}
      </div>
      {d.inputPreview ? (
        <div
          className="font-mono text-[10px] text-muted mt-1 leading-snug truncate"
          title={d.inputPreview}
        >
          {d.inputPreview}
        </div>
      ) : (
        <div className="font-mono text-[10px] text-muted mt-1 italic">
          no input template
        </div>
      )}

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-2 !w-2 !bg-muted !border-faint"
      />
    </div>
  );
}

export const nodeTypes = {
  agentNode: AgentNode,
} as const;
