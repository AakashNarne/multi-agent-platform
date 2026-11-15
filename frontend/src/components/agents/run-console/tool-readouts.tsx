import type * as React from "react";

import { TOOL_LABELS, argsSummary, duration, prettyArgs } from "./format";
import { Chevron } from "./glyphs";
import type { ToolCallRecord } from "./types";
import s from "./run-console.module.css";

function stateWord(state: ToolCallRecord["state"]): string {
  return state === "ok"
    ? "ok"
    : state === "failed"
      ? "failed"
      : state === "running"
        ? "running"
        : "queued";
}

function resultText(t: ToolCallRecord): string {
  if (t.result !== null) return t.result || "(empty result)";
  return t.state === "running" || t.state === "requested"
    ? "Waiting for the result."
    : "(nothing)";
}

/** Each tool call as a compact instrument readout; its result folds away. */
export function ToolReadouts({ tools }: { tools: ToolCallRecord[] }): React.ReactElement {
  return (
    <ol className={s.tools} aria-label="Tool calls">
      {tools.map((t) => (
        <li key={t.key}>
          <details className={s.tool} data-state={t.state}>
            <summary className={s.toolSummary}>
              <span className={s.toolMark} aria-hidden="true" />
              <span className={s.toolName} title={TOOL_LABELS[t.name] ?? t.name}>
                {t.name}
              </span>
              <span className={s.toolArgs}>{argsSummary(t.args)}</span>
              <span className={s.toolFigure}>
                <span className={s.toolWord}>{stateWord(t.state)}</span>
                {t.ms !== null ? ` ${duration(t.ms)}` : ""}
              </span>
              <Chevron />
            </summary>
            <div className={s.toolBody}>
              <span className={s.toolLabel}>Asked with</span>
              <pre>{prettyArgs(t.args)}</pre>
              <span className={s.toolLabel}>Got back</span>
              <pre>{resultText(t)}</pre>
            </div>
          </details>
        </li>
      ))}
    </ol>
  );
}
