"use client";

import * as React from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";

import { Readout } from "@/components/panel/readout";
import { Tape, TapeRow } from "@/components/panel/tape";
import { StatusChip } from "@/components/instrument/status-chip";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { describeEvent, eventPhase, eventTone, plainError } from "@/components/runs/event-format";
import { clockTime, duration, formatMs, runStatus } from "@/components/runs/run-status";
import {
  useAgents,
  useCancelRun,
  useRunCostSummary,
  useRunEventStream,
  useRunMessages,
  useWorkflows,
} from "@/lib/api/hooks";
import type { MessageRead, RunRead } from "@/lib/api/types";
import { eventKey } from "@/lib/api/event-key";

import styles from "./run-detail.module.css";

/**
 * One run, read top to bottom: what it was, how it ended, what happened on
 * the way, and what was said. Hosted beside the list on /runs and inside a
 * dialog on the agent console.
 *
 * Messages and the cost rollup are fetched once on open, so if the run was
 * still live then, both are refetched exactly once when the stream reports a
 * terminal event.
 */

const TERMINAL_EVENT_TYPES = new Set(["run.completed", "run.failed", "run.cancelled"]);

const TRIGGER_WORDS: Record<RunRead["trigger_type"], string> = {
  manual: "Started by you",
  cron: "On a schedule",
  webhook: "From a webhook",
};

function stamp(iso: string | null): string {
  return iso === null ? "--:--:--" : clockTime(iso);
}

export function RunDetail({ run }: { run: RunRead | null }): React.ReactElement {
  const isTerminal =
    run !== null &&
    (run.status === "completed" || run.status === "failed" || run.status === "cancelled");

  const stream = useRunEventStream(run !== null && !isTerminal ? run.id : null);
  const messages = useRunMessages(run?.id ?? null);
  const cost = useRunCostSummary(run?.id ?? null);
  const agents = useAgents();
  const workflows = useWorkflows();
  const cancel = useCancelRun();
  const qc = useQueryClient();

  const { refetch: refetchMessages } = messages;
  const { refetch: refetchCost } = cost;
  const settledRef = React.useRef(false);
  React.useEffect(() => {
    settledRef.current = false;
  }, [run?.id]);
  React.useEffect(() => {
    if (settledRef.current) return;
    if (!stream.events.some((e) => TERMINAL_EVENT_TYPES.has(e.type))) return;
    settledRef.current = true;
    void refetchMessages();
    void refetchCost();
    void qc.invalidateQueries({ queryKey: ["runs"] });
  }, [stream.events, refetchMessages, refetchCost, qc]);

  if (run === null) {
    return (
      <section className={styles.detail} aria-label="Run detail">
        <p className={styles.quiet}>
          Pick a run from the list to read what it did. Nothing has run in this window yet.
        </p>
      </section>
    );
  }

  const name =
    run.type === "agent"
      ? (agents.data?.find((a) => a.id === run.target_id)?.name ??
        (agents.isPending ? "Agent" : "Deleted agent"))
      : (workflows.data?.find((w) => w.id === run.target_id)?.name ??
        (workflows.isPending ? "Workflow" : "Deleted workflow"));
  const targetHref =
    run.type === "agent" ? `/agents?agent=${run.target_id}` : `/workflows/${run.target_id}`;

  const err = run.error === null ? null : plainError(run.error);
  const canCancel = run.status === "running" || run.status === "pending";

  const onCancel = (): void => {
    cancel.mutate(run.id, {
      onSettled: () => {
        void qc.invalidateQueries({ queryKey: ["runs"] });
        void qc.invalidateQueries({ queryKey: ["run", run.id] });
      },
    });
  };

  /* The run's own lifecycle, then whatever the live stream adds. */
  const ending =
    run.status === "completed"
      ? { body: "Run completed", tone: "default" as const }
      : run.status === "failed"
        ? { body: `Run failed: ${err?.summary ?? "no reason was recorded"}`, tone: "danger" as const }
        : run.status === "cancelled"
          ? { body: "Run cancelled, stopped before it finished", tone: "muted" as const }
          : null;

  return (
    <section className={styles.detail} aria-label="Run detail">
      <header className={styles.head}>
        <div className={styles.headLine}>
          <StatusChip status={runStatus(run.status)} />
          <span className={styles.kind}>
            {run.type === "agent" ? "Agent run" : "Workflow run"} · {TRIGGER_WORDS[run.trigger_type]}
          </span>
        </div>
        <h2 className={styles.name} title={name}>
          <Link href={targetHref}>{name}</Link>
        </h2>
        <span className={styles.id}>{run.id}</span>
        {canCancel ? (
          <div className={styles.actions}>
            <Button variant="destructive" size="sm" onClick={onCancel} disabled={cancel.isPending}>
              {cancel.isPending ? "Stopping…" : "Stop this run"}
            </Button>
            {cancel.isError ? (
              <span className={styles.inlineError} role="alert">
                Couldn’t stop it: {cancel.error.message}. Try again in a moment.
              </span>
            ) : null}
          </div>
        ) : null}
      </header>

      <div className={styles.readouts}>
        <Readout label="Started" mono>
          {stamp(run.started_at ?? run.created_at)}
        </Readout>
        <Readout label="Took" mono>
          {duration(run.started_at, run.completed_at)}
        </Readout>
        <Readout label="Tokens in / out" mono>
          {cost.data === undefined
            ? "—"
            : `${cost.data.tokens_in.toLocaleString()} / ${cost.data.tokens_out.toLocaleString()}`}
        </Readout>
        <Readout label="Model time" mono>
          {cost.data === undefined || cost.data.latency_ms === 0 ? "—" : formatMs(cost.data.latency_ms)}
        </Readout>
      </div>

      {err !== null && run.error !== null ? (
        <div className={styles.error} role="note">
          <svg className={styles.errorMark} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M6 1 11 6 6 11 1 6Z" fill="currentColor" />
          </svg>
          <div className={styles.errorText}>
            <p className={styles.errorSummary}>{err.summary}.</p>
            <p className={styles.errorFix}>{err.fix}</p>
            <details className={styles.raw}>
              <summary>What the engine reported</summary>
              <pre>{run.error}</pre>
            </details>
          </div>
        </div>
      ) : null}

      <div className={styles.section}>
        <div className={styles.sectionHead}>
          <h3>What happened</h3>
          {!isTerminal ? (
            <span className={styles.live}>
              {stream.connected ? "Following live" : "Connecting…"}
            </span>
          ) : null}
        </div>
        <Tape tailKey={stream.events.length}>
          <TapeRow time={stamp(run.created_at)} phase="queued" tone="muted">
            Queued · {TRIGGER_WORDS[run.trigger_type].toLowerCase()}
          </TapeRow>
          {run.started_at !== null ? (
            <TapeRow time={stamp(run.started_at)} phase="started">
              Started running
            </TapeRow>
          ) : null}
          {stream.events.map((e) => (
            <TapeRow
              key={eventKey(e)}
              time={e.ts === undefined ? "" : clockTime(new Date(e.ts * 1000).toISOString())}
              phase={eventPhase(e.type)}
              tone={eventTone(e.type)}
            >
              {describeEvent(e)}
            </TapeRow>
          ))}
          {ending !== null ? (
            <TapeRow
              time={stamp(run.completed_at ?? run.updated_at)}
              phase={run.status === "completed" ? "done" : run.status === "failed" ? "failed" : "stopped"}
              tone={ending.tone}
              figure={duration(run.started_at, run.completed_at)}
            >
              {ending.body}
            </TapeRow>
          ) : null}
        </Tape>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHead}>
          <h3>Transcript</h3>
          <span className={styles.count}>{messages.data?.length ?? 0}</span>
        </div>
        {messages.isPending ? (
          <div className={styles.skeletons}>
            <Skeleton style={{ width: "40%" }} />
            <Skeleton style={{ width: "90%" }} />
            <Skeleton style={{ width: "75%" }} />
          </div>
        ) : messages.isError ? (
          <p className={styles.inlineError}>
            Couldn’t load the transcript: {messages.error.message}. It will retry on its own.
          </p>
        ) : messages.data.length === 0 ? (
          <p className={styles.quiet}>
            {isTerminal ? "This run didn’t record any messages." : "Messages appear here as the run works."}
          </p>
        ) : (
          <ol className={styles.messages}>
            {messages.data.map((m) => (
              <Message key={m.id} message={m} />
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

const ROLE_WORDS: Record<string, string> = {
  user: "Input",
  assistant: "Reply",
  tool: "Tool result",
  system: "Instructions",
};

function Message({ message: m }: { message: MessageRead }): React.ReactElement {
  const role = ROLE_WORDS[m.role] ?? m.role;
  return (
    <li className={styles.message} data-role={m.role}>
      <div className={styles.messageHead}>
        <span className={styles.role}>{role}</span>
        <span className={styles.messageMeta}>
          {m.tokens_out > 0 ? `${m.tokens_in}→${m.tokens_out} tok` : ""}
          {m.latency_ms > 0 ? ` · ${formatMs(m.latency_ms)}` : ""}
        </span>
      </div>
      <div className={m.role === "tool" ? styles.contentMono : styles.content}>
        {m.content}
      </div>
    </li>
  );
}
