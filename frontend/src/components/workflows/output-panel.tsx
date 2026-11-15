"use client";

import * as React from "react";

import { MarkdownContent } from "@/components/agents/markdown-content";
import { StatusChip } from "@/components/instrument/status-chip";
import { describeEvent } from "@/components/runs/event-format";
import type { Status } from "@/components/runs/run-status";
import { Tape, TapeRow } from "@/components/panel/tape";
import { Button } from "@/components/ui/button";
import type { WorkflowRunState } from "@/lib/workflows/run-state";
import { detectProviderError } from "@/components/workflows/provider-error";
import type { RunEvent } from "@/lib/api/types";
import { eventKey } from "@/lib/api/event-key";

import { CheckIcon, ChevronIcon, CloseIcon, CopyIcon } from "./icons";
import styles from "./output-panel.module.css";

/**
 * The drawer under the canvas: what the current run produced, and the raw
 * event stream behind it. Charcoal, because it is watched, not authored.
 */

interface OutputPanelProps {
  runState: WorkflowRunState;
  events: RunEvent[];
  activeRunId: string;
  connected: boolean;
  streamError: string | null;
  expanded: boolean;
  onToggle: () => void;
  onClose: () => void;
  /** nodeKey -> agent display name, for friendlier headings. */
  nodeLabels: Record<string, string>;
}

type Tab = "result" | "activity";

const RUN_STATUS: Record<WorkflowRunState["runStatus"], Status> = {
  idle: "queued",
  pending: "queued",
  running: "running",
  completed: "ok",
  completed_with_errors: "failed",
  failed: "failed",
};

export function OutputPanel({
  runState,
  events,
  activeRunId,
  connected,
  streamError,
  expanded,
  onToggle,
  onClose,
  nodeLabels,
}: OutputPanelProps): React.ReactElement {
  const [tab, setTab] = React.useState<Tab>("result");

  const running = runState.runStatus === "running" || runState.runStatus === "pending";

  return (
    <section className={styles.panel} data-expanded={expanded ? "true" : "false"} aria-label="Run output">
      <header className={styles.bar}>
        <button type="button" className={styles.toggle} onClick={onToggle} aria-expanded={expanded}>
          <span className={styles.chevron}>
            <ChevronIcon />
          </span>
          Run output
        </button>
        <StatusChip status={RUN_STATUS[runState.runStatus]}>
          {runState.runStatus === "idle" ? "Starting" : undefined}
        </StatusChip>
        <span className={styles.id} title={activeRunId}>
          {activeRunId.slice(0, 8)}
        </span>
        {running ? (
          <span className={styles.live} data-connected={connected ? "true" : "false"}>
            {connected ? "Live" : "Connecting…"}
          </span>
        ) : null}
        {streamError !== null ? (
          <span className={styles.streamError} role="status">
            Live updates dropped: {streamError}
          </span>
        ) : null}

        <span className={styles.spacer} />

        <div className={styles.tabs} role="group" aria-label="Output view">
          <button type="button" onClick={() => setTab("result")} aria-pressed={tab === "result"}>
            Result
          </button>
          <button type="button" onClick={() => setTab("activity")} aria-pressed={tab === "activity"}>
            Activity <span className={styles.count}>{events.length}</span>
          </button>
        </div>
        <Button variant="ghost" size="icon" className={styles.close} onClick={onClose} aria-label="close output panel">
          <CloseIcon />
        </Button>
      </header>

      {expanded ? (
        <div className={styles.body}>
          {tab === "result" ? (
            <ResultView runState={runState} nodeLabels={nodeLabels} />
          ) : events.length === 0 ? (
            <p className={styles.quiet}>No events yet. They stream in here as each step starts and finishes.</p>
          ) : (
            <Tape tailKey={events.length}>
              {events.map((e) => (
                <TapeRow
                  key={eventKey(e)}
                  time={e.ts !== undefined ? new Date(e.ts * 1000).toLocaleTimeString("en-GB") : ""}
                  phase={family(e.type)}
                  tone={e.type.includes("failed") ? "danger" : e.type.includes("skipped") ? "muted" : "default"}
                >
                  <code className={styles.type}>{e.type}</code> {describeEvent(e)}
                </TapeRow>
              ))}
            </Tape>
          )}
        </div>
      ) : null}
    </section>
  );
}

function ResultView({
  runState,
  nodeLabels,
}: {
  runState: WorkflowRunState;
  nodeLabels: Record<string, string>;
}): React.ReactElement {
  const { runStatus, finalOutputs, nodeOutputs, nodeStatuses, skipReasons, nodeErrors, runError } = runState;

  if (runStatus === "failed" && runError) {
    return (
      <div className={styles.failure} role="alert">
        <span className={styles.diamond} aria-hidden="true" />
        <div>
          <p className={styles.failureTitle}>The run stopped before it finished</p>
          <p className={styles.failureText}>{runError}</p>
          <p className={styles.quiet}>Check the failing step’s agent and its input, then run again.</p>
        </div>
      </div>
    );
  }

  const outputs = Object.keys(finalOutputs).length > 0 ? finalOutputs : nodeOutputs;
  const outputEntries = Object.entries(outputs);
  const skippedEntries = Object.entries(skipReasons);
  const failedEntries = Object.entries(nodeErrors);

  if (outputEntries.length === 0 && skippedEntries.length === 0 && failedEntries.length === 0) {
    return (
      <p className={styles.quiet}>
        {runStatus === "running" || runStatus === "pending" || runStatus === "idle"
          ? "Working. Each step’s answer appears here the moment it finishes."
          : "This run finished without producing an answer."}
      </p>
    );
  }

  return (
    <div className={styles.results}>
      {outputEntries.map(([nodeId, text]) => (
        <article key={nodeId} className={styles.result}>
          <header className={styles.resultHead}>
            <span className={styles.resultName}>
              <span className={styles.okMark} aria-hidden="true" />
              {nodeLabels[nodeId] ?? nodeId}
              {nodeStatuses[nodeId] === "running" ? <span className={styles.quietInline}> · still working</span> : null}
            </span>
            <CopyButton text={text} />
          </header>
          <div className={styles.markdown}>
            <MarkdownContent content={text} />
          </div>
        </article>
      ))}
      {failedEntries.map(([nodeId, err]) => (
        <NodeError key={nodeId} label={nodeLabels[nodeId] ?? nodeId} err={err} />
      ))}
      {skippedEntries.map(([nodeId, reason]) => (
        <article key={nodeId} className={styles.result} data-tone="skipped">
          <header className={styles.resultHead}>
            <span className={styles.resultName}>
              <span className={styles.skipMark} aria-hidden="true" />
              {nodeLabels[nodeId] ?? nodeId} was skipped
            </span>
          </header>
          <p className={styles.quiet}>{reason}</p>
        </article>
      ))}
    </div>
  );
}

function NodeError({
  label,
  err,
}: {
  label: string;
  err: string;
}): React.ReactElement {
  const provider = detectProviderError(err);

  return (
    <article className={styles.result} data-tone="failed">
      <header className={styles.resultHead}>
        <span className={styles.resultName}>
          <span className={styles.diamond} aria-hidden="true" />
          {provider?.title ?? `${label} failed`}
        </span>
      </header>
      {provider ? (
        <>
          <p className={styles.providerExplanation}>{provider.explanation}</p>
          <p className={styles.providerStep}>Step: {label}</p>
          <details className={styles.technicalDetails}>
            <summary>Technical details</summary>
            <pre className={styles.failureText}>{provider.raw}</pre>
          </details>
        </>
      ) : (
        <p className={styles.failureText}>{err}</p>
      )}
    </article>
  );
}

/**
 * The tape's phase column is sized for a short label, and a workflow event
 * type ("workflow.node.completed") is not one. The family goes in the column
 * so the rows still scan vertically; the full type stays at the head of the
 * detail, where it has room.
 */
function family(type: string): string {
  const parts = type.replace(/^workflow\./, "").split(".");
  return parts[0] ?? type;
}

function CopyButton({ text }: { text: string }): React.ReactElement {
  const [copied, setCopied] = React.useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label="copy output"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}
