"use client";

import * as React from "react";
import Link from "next/link";

import { RunDialog } from "@/components/runs/run-dialog";
import { StatusChip } from "@/components/instrument/status-chip";
import { runStatus } from "@/components/runs/run-status";
import { useAgents, useHealth, useRuns, useWorkflows } from "@/lib/api/hooks";
import type { RunRead } from "@/lib/api/types";

import styles from "./focused-workspace.module.css";

function textValue(record: Record<string, unknown> | null, keys: string[]): string | null {
  if (record === null) return null;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim() !== "") return value.trim();
  }
  return null;
}

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/** A quiet, real-data landing view: one current run in focus, history on demand. */
export function FocusedWorkspace(): React.ReactElement {
  const agents = useAgents();
  const workflows = useWorkflows();
  const health = useHealth();
  const runs = useRuns({ hours: 24, limit: 50 });
  const [inspecting, setInspecting] = React.useState<RunRead | null>(null);

  const runList = runs.data ?? [];
  const focused = runList.find((run) => run.status === "running" || run.status === "pending") ?? runList[0] ?? null;
  const nameOf = (run: RunRead): string =>
    run.type === "agent"
      ? (agents.data?.find((agent) => agent.id === run.target_id)?.name ?? "Agent")
      : (workflows.data?.find((workflow) => workflow.id === run.target_id)?.name ?? "Workflow");
  const targetHref = focused === null
    ? null
    : focused.type === "agent"
      ? `/agents?agent=${focused.target_id}`
      : `/workflows/${focused.target_id}`;
  const request = focused === null ? null : textValue(focused.input, ["input", "prompt", "message", "query"]);
  const result = focused === null ? null : textValue(focused.output, ["output", "result", "response", "message"]);
  const queue = runList.filter((run) => run.id !== focused?.id).slice(0, 8);
  const hasRuns = runs.isPending || runList.length > 0;

  return (
    <div className={styles.workspace}>
      <header className={styles.intro}>
        <div>
          <p className={styles.kicker}>Local workspace</p>
          <h1>Your work</h1>
          <p className={styles.lede}>
            {health.isError
              ? "The local engine is offline. Start it to see live work here."
              : "A clear view of what your agents and workflows are doing."}
          </p>
        </div>
        <div className={styles.actions}>
          <Link href="/agents?new=1" className={styles.primary}>New agent</Link>
          <Link href="/library" className={styles.secondary}>Browse agents</Link>
        </div>
      </header>

      <section className={styles.focus} aria-labelledby="focus-title">
        <div className={styles.focusTop}>
          <div>
            <p className={styles.sectionLabel}>{focused && (focused.status === "running" || focused.status === "pending") ? "In progress" : "Current focus"}</p>
            <h2 id="focus-title">
              {focused === null
                ? runs.isPending
                  ? "Checking for work…"
                  : "Nothing running right now"
                : nameOf(focused)}
            </h2>
          </div>
          {focused !== null ? <StatusChip status={runStatus(focused.status)} /> : null}
        </div>

        {focused === null ? (
          <p className={styles.emptyState}>
            Your recent runs will appear here. Create an agent or start a workflow when you’re ready.
          </p>
        ) : (
          <>
            <p className={styles.runKind}>{focused.type === "agent" ? "Agent run" : "Workflow run"} · {focused.trigger_type === "cron" ? "Scheduled" : focused.trigger_type === "webhook" ? "Webhook" : "Started by you"} · {timeLabel(focused.created_at)}</p>
            {request !== null ? <p className={styles.request}><span>You asked</span>{request}</p> : null}
            {result !== null ? (
              <p className={styles.result}><span>Latest output</span>{result}</p>
            ) : focused.error !== null ? (
              <p className={styles.error}><span>Needs attention</span>{focused.error}</p>
            ) : focused.status === "running" || focused.status === "pending" ? (
              <p className={styles.liveNote}>This run is still active. Open its details to follow the live steps and messages.</p>
            ) : (
              <p className={styles.liveNote}>Open the run to review its steps, messages, and outcome.</p>
            )}
            <div className={styles.focusActions}>
              <button type="button" onClick={() => setInspecting(focused)}>Run details</button>
              {targetHref !== null ? <Link href={targetHref}>{focused.type === "agent" ? "Open agent" : "Open workflow"} ↗</Link> : null}
            </div>
          </>
        )}
      </section>

      <details className={styles.queue}>
        <summary>
          <span>Recent work</span>
          <span className={styles.queueMeta}>{runs.isPending ? "Loading" : `${runList.length} in the last 24 hours`}</span>
        </summary>
        <div className={styles.queueBody}>
          {runs.isError ? (
            <p className={styles.emptyState}>Couldn’t load recent work. Check the local engine and try again.</p>
          ) : runList.length === 0 && !runs.isPending ? (
            <p className={styles.emptyState}>No runs in the last 24 hours.</p>
          ) : (
            <>
              {focused !== null ? <QueueRow run={focused} name={nameOf(focused)} onSelect={setInspecting} /> : null}
              {queue.map((run) => <QueueRow key={run.id} run={run} name={nameOf(run)} onSelect={setInspecting} />)}
            </>
          )}
        </div>
      </details>

      {!hasRuns && !agents.isPending && (agents.data?.length ?? 0) === 0 ? (
        <p className={styles.firstRun}>New here? <Link href="/library">Install a ready-made agent</Link> or <Link href="/agents?new=1">build your own</Link>.</p>
      ) : null}

      <RunDialog run={inspecting} onClose={() => setInspecting(null)} />
    </div>
  );
}

function QueueRow({
  run,
  name,
  onSelect,
}: {
  run: RunRead;
  name: string;
  onSelect: (run: RunRead) => void;
}): React.ReactElement {
  return (
    <button className={styles.queueRow} type="button" onClick={() => onSelect(run)}>
      <span className={styles.queueName}>{name}<small>{run.type === "agent" ? "Agent" : "Workflow"} · {timeLabel(run.created_at)}</small></span>
      <StatusChip status={runStatus(run.status)} />
      <span className={styles.inspectMark} aria-hidden="true">↗</span>
    </button>
  );
}
