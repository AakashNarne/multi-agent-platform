"use client";

import * as React from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";

import { type Status } from "@/components/runs/run-status";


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

/*
 * The data shape lives in lib/workflows/node-data.ts — translate.ts and
 * run-state.ts depend on it and must not depend on a view component. Re-exported
 * here so existing importers keep working.
 */
export type { NodeRunStatus, AgentNodeData } from "@/lib/workflows/node-data";
import type { NodeRunStatus, AgentNodeData } from "@/lib/workflows/node-data";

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

export function AgentNode({ data }: NodeProps): React.ReactElement {
  const d = data as unknown as AgentNodeData;
  return (
    <div
    >
      <Handle
        type="target"
        position={Position.Top}
        aria-label="drop a connection here"
      />

      <div>
        <span>
          {d.nodeKey}
        </span>
        {d.status !== "idle" ? (
          <span>
            <span>{STATUS_MARK[d.status]}</span>
            {STATUS_LABEL[d.status]}
          </span>
        ) : null}
      </div>

      <div>
        <div
          title={d.agentName}
        >
          {d.agentName}
        </div>
        <div
          title={d.inputPreview}
        >
          {d.inputPreview === "" ? "no input template" : d.inputPreview}
        </div>
        {d.outputPreview !== undefined ? (
          <div
            title={d.outputPreview}
          >
            {d.outputPreview}
          </div>
        ) : null}
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        aria-label="drag to connect to another step"
      />
    </div>
  );
}

export const nodeTypes = {
  agentNode: AgentNode,
} as const;
