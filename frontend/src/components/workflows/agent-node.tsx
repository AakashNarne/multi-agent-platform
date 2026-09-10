"use client";

import * as React from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";

import { StatusMark, type Status } from "@/components/panel/status-mark";
import { cn } from "@/lib/utils";

/**
 * A workflow step on the canvas.
 *
 * Presentation only — the data shape below is what `translate.ts` builds and
 * what `run-state.ts` drives, and none of it changes here. What changes is
 * that the step stops being a rounded card with a 15px semibold headline and
 * becomes the same thing every other surface in the app is: a hairline frame
 * with a 20px title bar carrying an id and a status mark, and a mono body.
 * A canvas full of cards inside a panel app reads as a different product.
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

const STATUS_LABEL: Record<NodeRunStatus, string> = {
  idle: "",
  pending: "queued",
  running: "running",
  completed: "ok",
  failed: "failed",
  skipped: "skipped",
};

/** The canvas uses the same five state marks the rest of the app does. */
const STATUS_MARK: Record<NodeRunStatus, Status> = {
  idle: "idle",
  pending: "queued",
  running: "running",
  completed: "ok",
  failed: "failed",
  skipped: "idle",
};

const STATUS_BORDER: Record<NodeRunStatus, string> = {
  idle: "border-faint",
  pending: "border-faint",
  running: "border-state-running",
  completed: "border-state-success",
  failed: "border-state-failed",
  skipped: "border-faint",
};

// `!` throughout because React Flow ships its own handle geometry inline.
const HANDLE_CLASS =
  "!size-2.5 !rounded-none !border !border-faint !bg-panel transition-colors duration-motion-fast ease-morph hover:!bg-accent";

export function AgentNode({ data }: NodeProps): React.ReactElement {
  const d = data as unknown as AgentNodeData;
  return (
    <div
      className={cn(
        "w-[220px] border bg-elevated transition-colors duration-motion-standard ease-morph",
        STATUS_BORDER[d.status],
        d.selected === true &&
          "border-accent [box-shadow:inset_2px_0_0_0_hsl(var(--accent))]",
      )}
    >
      <Handle
        type="target"
        position={Position.Top}
        className={HANDLE_CLASS}
        aria-label="drop a connection here"
      />

      <div className="flex h-5 items-center justify-between gap-2 border-b border-faint bg-panel px-2">
        <span className="truncate font-mono text-[10px] uppercase tracking-[0.1em] text-metadata">
          {d.nodeKey}
        </span>
        {d.status !== "idle" ? (
          <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-metadata">
            <StatusMark status={STATUS_MARK[d.status]} />
            {STATUS_LABEL[d.status]}
          </span>
        ) : null}
      </div>

      <div className="px-2 py-1.5">
        <div
          className={cn(
            "truncate font-mono text-[12px] leading-5",
            d.bound ? "text-foreground" : "text-destructive",
          )}
          title={d.agentName}
        >
          {d.agentName}
        </div>
        <div
          className="truncate font-mono text-[10px] leading-4 text-metadata"
          title={d.inputPreview}
        >
          {d.inputPreview === "" ? "no input template" : d.inputPreview}
        </div>
        {d.outputPreview !== undefined ? (
          <div
            className="mt-1.5 truncate border-t border-faint pt-1.5 font-mono text-[10px] leading-4 text-accent-text"
            title={d.outputPreview}
          >
            {d.outputPreview}
          </div>
        ) : null}
      </div>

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
