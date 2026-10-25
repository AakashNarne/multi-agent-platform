"use client";

import * as React from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";

import { identityColor, monogram } from "@/components/instrument/identity";

import styles from "./agent-node.module.css";

/**
 * A workflow step on the canvas, drawn as a small instrument plate: the
 * agent's identity monogram inside a status ring, its name, and a mono line
 * of facts. The ring carries the run: an animated rust arc while the step
 * works, a closed teal ring when it is done, a rust diamond when it failed,
 * a dashed ring when it was skipped or is waiting its turn.
 *
 * Presentation only — the data shape is what `translate.ts` builds and what
 * `run-state.ts` drives. The builder adds two display-only keys at render
 * time, `agentId` and `toolCount`, through the shape's index signature.
 */

/*
 * The data shape lives in lib/workflows/node-data.ts — translate.ts and
 * run-state.ts depend on it and must not depend on a view component. Re-exported
 * here so existing importers keep working.
 */
export type { NodeRunStatus, AgentNodeData } from "@/lib/workflows/node-data";
import type { NodeRunStatus, AgentNodeData } from "@/lib/workflows/node-data";

const STATUS_WORD: Record<NodeRunStatus, string> = {
  idle: "",
  pending: "Waiting",
  running: "Working",
  completed: "Done",
  failed: "Failed",
  skipped: "Skipped",
};

const RING_R = 17;
const RING_C = 2 * Math.PI * RING_R;

function StatusRing({ status }: { status: NodeRunStatus }): React.ReactElement {
  return (
    <svg className={styles.ring} viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      <circle className={styles.ringTrack} cx="20" cy="20" r={RING_R} />
      {status === "running" ? (
        <circle
          className={styles.ringArc}
          cx="20"
          cy="20"
          r={RING_R}
          strokeDasharray={`${RING_C * 0.28} ${RING_C}`}
        />
      ) : null}
    </svg>
  );
}

export function AgentNode({ data }: NodeProps): React.ReactElement {
  const d = data as unknown as AgentNodeData;
  const agentId = typeof d.agentId === "string" ? d.agentId : null;
  const toolCount = typeof d.toolCount === "number" ? d.toolCount : null;
  const colour = d.bound && agentId !== null ? identityColor(agentId) : "transparent";
  const word = STATUS_WORD[d.status];

  return (
    <div
      className={styles.plate}
      data-plate=""
      data-status={d.status}
      data-selected={d.selected === true ? "true" : undefined}
      data-bound={d.bound ? "true" : "false"}
    >
      <Handle
        type="target"
        position={Position.Top}
        className={styles.handle}
        aria-label="drop a connection here"
      />

      <div className={styles.head}>
        <span className={styles.badge}>
          <StatusRing status={d.status} />
          <span className={styles.monogram} style={{ background: colour }}>
            {d.bound ? monogram(d.agentName) : "?"}
          </span>
          {d.status === "failed" ? <span className={styles.diamond} /> : null}
          {d.status === "completed" ? (
            <span className={styles.tick}>
              <svg width="8" height="8" viewBox="0 0 8 8">
                <path d="M1.3 4.2 3.2 6 6.8 2" fill="none" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            </span>
          ) : null}
        </span>

        <span className={styles.title}>
          <span className={styles.name} title={d.agentName}>
            {d.bound ? d.agentName : "No agent picked"}
          </span>
          <span className={styles.facts}>
            <span>{d.nodeKey}</span>
            {toolCount !== null ? (
              <span>
                {toolCount} {toolCount === 1 ? "tool" : "tools"}
              </span>
            ) : null}
          </span>
        </span>
      </div>

      <div className={styles.input} title={d.inputPreview}>
        {d.inputPreview === "" ? <span className={styles.none}>No input yet</span> : d.inputPreview}
      </div>

      {d.outputPreview !== undefined || word !== "" ? (
        <div className={styles.foot}>
          {word !== "" ? (
            <span className={styles.word}>
              {word}
            </span>
          ) : null}
          {d.outputPreview !== undefined ? (
            <span className={styles.output} title={d.outputPreview}>
              {d.outputPreview}
            </span>
          ) : null}
        </div>
      ) : null}

      <Handle
        type="source"
        position={Position.Bottom}
        className={styles.handle}
        aria-label="drag to connect to another step"
      />
    </div>
  );
}

export const nodeTypes = {
  agentNode: AgentNode,
} as const;
