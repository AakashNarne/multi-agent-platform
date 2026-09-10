"use client";

import * as React from "react";

import { Pane } from "@/components/panel/pane";
import { Readout } from "@/components/panel/readout";
import { StatusMark } from "@/components/panel/status-mark";
import { Tape, TapeRow } from "@/components/panel/tape";
import { describeEvent } from "@/components/runs/event-format";
import {
  clockTime,
  duration,
  formatMs,
  runStatus,
} from "@/components/runs/run-status";
import {
  useRunCostSummary,
  useRunEventStream,
  useRunMessages,
} from "@/lib/api/hooks";
import type { RunRead } from "@/lib/api/types";
import { cn } from "@/lib/utils";

/**
 * The run detail, as a pane rather than a modal.
 *
 * It used to be a `<Dialog>` over the list, which meant reading a run and
 * scanning the list were mutually exclusive and every comparison cost two
 * clicks and a scroll position. Side by side, selecting a row updates this
 * pane in place — which is the entire argument for the split.
 *
 * The data logic is unchanged from the drawer, including the one non-obvious
 * part: messages and the cost rollup are fetched once on open, so if the run
 * was still live then, both are refetched exactly once when the stream reports
 * a terminal event.
 */

const TERMINAL_EVENT_TYPES = new Set([
  "run.completed",
  "run.failed",
  "run.cancelled",
]);

const ROLE_TONE: Record<string, string> = {
  assistant: "text-accent-text",
  user: "text-state-running",
  tool: "text-state-thinking",
};

export function RunDetail({ run }: { run: RunRead | null }): React.ReactElement {
  const isTerminal =
    run !== null &&
    (run.status === "completed" ||
      run.status === "failed" ||
      run.status === "cancelled");

  const stream = useRunEventStream(run !== null && !isTerminal ? run.id : null);
  const messages = useRunMessages(run?.id ?? null);
  const cost = useRunCostSummary(run?.id ?? null);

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
  }, [stream.events, refetchMessages, refetchCost]);

  if (run === null) {
    return (
      <Pane title="Run detail">
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-metadata">
          select a run
        </p>
      </Pane>
    );
  }

  return (
    <Pane
      flush
      title={
        <span className="flex min-w-0 items-center gap-2">
          <StatusMark status={runStatus(run.status)} />
          <span className="truncate font-mono text-[10px] uppercase tracking-[0.1em] text-foreground">
            {run.id.slice(0, 8)}
          </span>
          <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.1em] text-metadata">
            {run.type}
          </span>
        </span>
      }
      meta={<span>{run.status}</span>}
      bodyClassName="flex flex-col"
    >
      <div className="shrink-0 border-b border-faint p-3">
        <Readout label="target">{run.target_id.slice(0, 8)}</Readout>
        <Readout label="trigger">{run.trigger_type}</Readout>
        <Readout label="started">
          {run.started_at === null ? "—" : clockTime(run.started_at)}
        </Readout>
        <Readout label="duration">
          {duration(run.started_at, run.completed_at)}
        </Readout>
        <Readout label="tokens">
          {cost.data === undefined
            ? "—"
            : `${cost.data.tokens_in.toLocaleString()} / ${cost.data.tokens_out.toLocaleString()}`}
        </Readout>
        <Readout label="latency">
          {cost.data === undefined ? "—" : formatMs(cost.data.latency_ms)}
        </Readout>
      </div>

      {run.error !== null ? (
        <div className="shrink-0 border-b border-faint bg-destructive/10 px-3 py-2 font-mono text-[11px] leading-relaxed text-destructive">
          {run.error}
        </div>
      ) : null}

      {!isTerminal ? (
        <div className="flex min-h-0 shrink-0 flex-col border-b border-faint">
          <div className="flex h-6 shrink-0 items-center justify-between border-b border-faint bg-panel px-2.5 font-mono text-[10px] uppercase tracking-[0.1em] text-metadata">
            <span>live events</span>
            <span className="tabular-nums">
              {stream.connected ? "connected" : "connecting"} ·{" "}
              {stream.events.length}
            </span>
          </div>
          <div className="max-h-40">
            <Tape tailKey={stream.events.length}>
              {stream.events.map((e, i) => (
                <TapeRow
                  key={i}
                  time={
                    e.ts === undefined
                      ? ""
                      : clockTime(new Date(e.ts * 1000).toISOString())
                  }
                  phase={e.type.split(".").slice(-1)[0]}
                  tone={e.type.endsWith(".failed") ? "danger" : "default"}
                >
                  {describeEvent(e)}
                </TapeRow>
              ))}
            </Tape>
          </div>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-6 shrink-0 items-center justify-between border-b border-faint bg-panel px-2.5 font-mono text-[10px] uppercase tracking-[0.1em] text-metadata">
          <span>messages</span>
          <span className="tabular-nums">{messages.data?.length ?? 0}</span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {messages.isPending ? (
            <p className="p-3 font-mono text-[11px] text-metadata">loading…</p>
          ) : messages.data === undefined || messages.data.length === 0 ? (
            <p className="p-3 font-mono text-[11px] uppercase tracking-[0.08em] text-metadata">
              no messages
            </p>
          ) : (
            messages.data.map((m) => (
              <article
                key={m.id}
                className="border-b border-faint/60 px-3 py-2"
              >
                <header className="mb-1 flex items-baseline gap-3 font-mono text-[10px] uppercase tracking-[0.08em]">
                  <span className={cn(ROLE_TONE[m.role] ?? "text-metadata")}>
                    {m.role}
                  </span>
                  {m.tokens_out > 0 ? (
                    <span className="tabular-nums text-metadata">
                      {m.tokens_in}→{m.tokens_out} tok
                    </span>
                  ) : null}
                  {m.latency_ms > 0 ? (
                    <span className="tabular-nums text-metadata">
                      {m.latency_ms}ms
                    </span>
                  ) : null}
                </header>
                <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-secondary">
                  {m.content}
                </pre>
              </article>
            ))
          )}
        </div>
      </div>
    </Pane>
  );
}
