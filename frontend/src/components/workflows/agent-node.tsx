"use client";

import * as React from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { AlertTriangle } from "lucide-react";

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
  /** Short preview of the node's output from the latest run, if any. */
  outputPreview?: string;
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
  failed: "bg-state-failed",
  skipped: "bg-muted opacity-50",
};

const STATUS_PILL: Record<NodeRunStatus, string> = {
  idle: "",
  pending: "bg-muted/10 text-muted",
  running: "bg-accent/10 text-accent",
  completed: "bg-accent/10 text-accent",
  failed: "bg-state-failed/10 text-state-failed",
  skipped: "bg-muted/10 text-muted",
};

const STATUS_BORDER: Record<NodeRunStatus, string> = {
  idle: "border-faint",
  pending: "border-faint",
  running: "border-accent",
  completed: "border-accent",
  failed: "border-state-failed",
  skipped: "border-faint",
};

const HANDLE_CLASS =
  "!h-3.5 !w-3.5 !border-2 !border-faint !bg-muted transition-colors hover:!bg-accent";

export function AgentNode({
  data,
}: NodeProps): React.ReactElement {
  const d = data as unknown as AgentNodeData;
  return (
    <div
      className={cn(
        "min-w-[200px] max-w-[260px] rounded-lg border bg-elevated px-4 py-3 edge-highlight transition-colors duration-150",
        STATUS_BORDER[d.status],
        d.selected ? "ring-2 ring-ring ring-offset-2 ring-offset-canvas" : null,
      )}
    >
      <Handle
        type="target"
        position={Position.Top}
        className={HANDLE_CLASS}
        aria-label="drop a connection here"
      />

      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-xs text-muted truncate">{d.nodeKey}</span>
        {d.status !== "idle" ? (
          <span
            className={cn(
              "flex items-center gap-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium",
              STATUS_PILL[d.status],
            )}
          >
            {d.status === "failed" ? (
              <AlertTriangle className="h-2.5 w-2.5 shrink-0" aria-hidden />
            ) : (
              <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT[d.status])} />
            )}
            {STATUS_LABEL[d.status]}
          </span>
        ) : null}
      </div>

      <div
        className={cn(
          "text-[15px] font-semibold leading-snug truncate",
          d.bound ? "text-foreground" : "text-destructive",
        )}
        title={d.agentName}
      >
        {d.agentName}
      </div>
      {d.inputPreview ? (
        <div
          className="text-xs text-muted mt-1 leading-snug truncate"
          title={d.inputPreview}
        >
          {d.inputPreview}
        </div>
      ) : (
        <div className="text-xs text-muted mt-1 italic">no input template</div>
      )}
      {d.outputPreview ? (
        <div
          className="text-xs text-accent/80 mt-1 leading-snug truncate border-t border-faint pt-1"
          title={d.outputPreview}
        >
          → {d.outputPreview}
        </div>
      ) : null}

      <Handle
        type="source"
        position={Position.Bottom}
        className={HANDLE_CLASS}
        aria-label="drag to connect to another step"
      />
    </div>
  );
}

export const nodeTypes = {
  agentNode: AgentNode,
} as const;
