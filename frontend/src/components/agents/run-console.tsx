"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowUp,
  Check,
  Copy,
  Download,
  Pencil,
  RotateCw,
  Square,
} from "lucide-react";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { TOOL_LABELS } from "@/components/agents/agent-form";
import { MarkdownContent } from "@/components/agents/markdown-content";
import { RunDialog } from "@/components/runs/run-dialog";
import { Blanking } from "@/components/panel/blanking";
import { CountUp } from "@/components/panel/count-up";
import { Pane, PaneSection, PaneTitle } from "@/components/panel/pane";
import { Readout, ReadoutGroup } from "@/components/panel/readout";
import { Split } from "@/components/panel/split";
import { StatusMark, type Status } from "@/components/panel/status-mark";
import { Tape, TapeRow } from "@/components/panel/tape";
import { ToolButton } from "@/components/panel/toolbar";
import { cn } from "@/lib/utils";
import {
  useCancelRun,
  useRunAgent,
  useRunEventStream,
  useRunsByAgent,
  useTryTemplate,
} from "@/lib/api/hooks";
import type {
  AgentRead,
  AgentTemplate,
  ChatTurn,
  RunRead,
} from "@/lib/api/types";

/**
 * The run console.
 *
 * This was a centred 640px chat modal with bubbles, which is the wrong shape
 * for the thing it is showing: an agent turn is not a text message, it is a
 * run — it consumes tokens, calls tools, takes measurable time, and can fail
 * in ways a chat bubble has nowhere to put. So the surface is an instrument
 * with two columns: the transcript on the left as time/role/body rows on one
 * grid, and everything the run is *doing* on the right — token counts, tool
 * calls, the live event tape, and this agent's previous runs.
 *
 * It keeps the Radix `Dialog` underneath. Focus trap, Esc, overlay dismissal
 * and focus restoration are all load-bearing and none of them change here;
 * only the size and the interior do.
 *
 * TELEMETRY IS LOCAL, NOT DERIVED FROM THE LIVE STREAM. `useRunEventStream`
 * empties its event log the moment its run id goes null, which is exactly when
 * a run finishes — reading the counters straight off it would blank the whole
 * right column at the instant the operator wants to read it. So the events are
 * accumulated into local state as they arrive and cleared only when the next
 * run starts.
 */

/** Chat with a saved agent, or try a pre-built template without installing it. */
export type ConsoleSubject =
  | { kind: "agent"; agent: AgentRead }
  | { kind: "template"; template: AgentTemplate };

interface RunConsoleProps {
  subject: ConsoleSubject | null;
  onClose: () => void;
}

interface Turn {
  id: number;
  role: "user" | "assistant";
  content: string;
  /** Epoch ms, for the transcript's time gutter. */
  at: number;
  status?: "pending" | "error";
  tokensOut?: number;
  /** What the agent is doing right now while content is still empty, e.g.
   * "Using web search…" — cleared once real reply text starts streaming. */
  activity?: string | null;
}

interface TapeEntry {
  id: number;
  at: number;
  phase: string;
  text: string;
  tone: "default" | "muted" | "accent" | "danger";
  figure?: string;
}

interface Telemetry {
  tokensIn: number;
  tokensOut: number;
  llmCalls: number;
  toolCalls: number;
  toolMs: number;
  llmMs: number;
}

const NO_TELEMETRY: Telemetry = {
  tokensIn: 0,
  tokensOut: 0,
  llmCalls: 0,
  toolCalls: 0,
  toolMs: 0,
  llmMs: 0,
};

function clock(ms: number): string {
  return new Date(ms).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

/** mm:ss — the tape's time gutter is narrower than the transcript's. */
function shortClock(ms: number): string {
  return new Date(ms).toLocaleTimeString([], {
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function str(source: Record<string, unknown>, key: string): string | null {
  const v = source[key];
  return typeof v === "string" && v !== "" ? v : null;
}

function num(source: Record<string, unknown>, key: string): number {
  const v = source[key];
  return typeof v === "number" ? v : 0;
}

function preview(text: string, max = 72): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

/** Module-level so CountUp's effect isn't re-run by a new closure each render. */
function durationOrDash(ms: number): string {
  return ms === 0 ? "—" : duration(ms);
}

function duration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function RunConsole({
  subject,
  onClose,
}: RunConsoleProps): React.ReactElement {
  const open = subject !== null;
  const name =
    subject?.kind === "agent" ? subject.agent.name : subject?.template.name;
  const role =
    subject?.kind === "agent" ? subject.agent.role : subject?.template.role;

  const [turns, setTurns] = React.useState<Turn[]>([]);
  const [input, setInput] = React.useState("");
  const [activeRunId, setActiveRunId] = React.useState<string | null>(null);
  const [tape, setTape] = React.useState<TapeEntry[]>([]);
  const [telemetry, setTelemetry] = React.useState<Telemetry>(NO_TELEMETRY);
  const [runStart, setRunStart] = React.useState<number | null>(null);
  const [runEnd, setRunEnd] = React.useState<number | null>(null);
  const [now, setNow] = React.useState(() => Date.now());
  const [selectedRun, setSelectedRun] = React.useState<RunRead | null>(null);
  const idRef = React.useRef(0);
  const tapeIdRef = React.useRef(0);
  const pendingIdRef = React.useRef<number | null>(null);
  const processedRef = React.useRef(0);
  const taRef = React.useRef<HTMLTextAreaElement>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const run = useRunAgent();
  const tryTemplate = useTryTemplate();
  const cancelRun = useCancelRun();
  const stream = useRunEventStream(activeRunId);
  const agentId = subject?.kind === "agent" ? subject.agent.id : null;
  // Not gated on a disclosure any more: the history is a column of the
  // console, so it loads with it. TanStack dedupes it against My agents'
  // identical query when the console was opened from there.
  const history = useRunsByAgent(agentId, 20);

  const nextId = (): number => {
    idRef.current += 1;
    return idRef.current;
  };

  // Reset the conversation whenever the dialog opens for a (new) subject.
  React.useEffect(() => {
    if (subject !== null) {
      setTurns([]);
      setInput("");
      idRef.current = 0;
      tapeIdRef.current = 0;
      pendingIdRef.current = null;
      processedRef.current = 0;
      setActiveRunId(null);
      setTape([]);
      setTelemetry(NO_TELEMETRY);
      setRunStart(null);
      setRunEnd(null);
      setSelectedRun(null);
    }
  }, [subject]);

  // Keep the latest message in view.
  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  // The elapsed readout only needs to move while something is running.
  React.useEffect(() => {
    if (activeRunId === null) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [activeRunId]);

  // Apply live run events (streamed reply tokens, completion, failure) onto
  // the pending assistant turn as they arrive over the WebSocket, and fold the
  // same events into the tape and the counters beside it.
  React.useEffect(() => {
    if (activeRunId === null) {
      processedRef.current = 0;
      return;
    }
    const newEvents = stream.events.slice(processedRef.current);
    if (newEvents.length === 0) return;
    processedRef.current = stream.events.length;

    const entries: TapeEntry[] = [];
    const delta: Telemetry = { ...NO_TELEMETRY };
    const log = (
      at: number,
      phase: string,
      text: string,
      tone: TapeEntry["tone"] = "default",
      figure?: string,
    ): void => {
      tapeIdRef.current += 1;
      entries.push({ id: tapeIdRef.current, at, phase, text, tone, figure });
    };

    for (const ev of newEvents) {
      const payload = (ev.payload ?? {}) as Record<string, unknown>;
      const at = typeof ev.ts === "number" ? ev.ts * 1000 : Date.now();

      if (ev.type === "run.started") {
        log(at, "run", "started", "muted");
      } else if (ev.type === "message.created") {
        delta.tokensIn += num(payload, "tokens_in");
        delta.tokensOut += num(payload, "tokens_out");
        delta.llmMs += num(payload, "latency_ms");
        const msgRole = str(payload, "role") ?? "";
        const calls = payload["tool_calls"];
        if (msgRole === "assistant") {
          delta.llmCalls += 1;
          if (Array.isArray(calls) && calls.length > 0) {
            const names = calls
              .map((c) =>
                typeof c === "object" && c !== null
                  ? (str(c as Record<string, unknown>, "name") ?? "?")
                  : "?",
              )
              .join(", ");
            log(at, "llm", `requests ${names}`, "accent");
          } else {
            log(at, "llm", preview(str(payload, "content") ?? ""), "default");
          }
        } else if (msgRole === "tool") {
          log(at, "result", preview(str(payload, "content") ?? ""), "muted");
        }
      } else if (ev.type === "tool.called") {
        delta.toolCalls += 1;
        const tool = str(payload, "tool") ?? "tool";
        const args = payload["arguments"];
        log(
          at,
          "tool",
          `${tool}(${args === undefined ? "" : preview(JSON.stringify(args), 48)})`,
          "accent",
        );
      } else if (ev.type === "tool.completed") {
        const tool = str(payload, "tool") ?? "tool";
        const ok = payload["ok"] !== false;
        delta.toolMs += num(payload, "latency_ms");
        log(
          at,
          "tool",
          `${tool} ${ok ? "ok" : "failed"}`,
          ok ? "muted" : "danger",
          duration(num(payload, "latency_ms")),
        );
      } else if (ev.type === "run.completed") {
        log(
          at,
          "run",
          "completed",
          "default",
          `${num(payload, "tokens_out")} tok`,
        );
      } else if (ev.type === "run.failed") {
        log(at, "run", str(payload, "error") ?? "failed", "danger");
      } else if (ev.type === "run.cancelled") {
        log(at, "run", "cancelled", "muted");
      }
    }

    if (entries.length > 0) setTape((prev) => [...prev, ...entries]);
    setTelemetry((prev) => ({
      tokensIn: prev.tokensIn + delta.tokensIn,
      tokensOut: prev.tokensOut + delta.tokensOut,
      llmCalls: prev.llmCalls + delta.llmCalls,
      toolCalls: prev.toolCalls + delta.toolCalls,
      toolMs: prev.toolMs + delta.toolMs,
      llmMs: prev.llmMs + delta.llmMs,
    }));

    const pendingId = pendingIdRef.current;
    if (pendingId === null) return;

    // The run row this console just produced is now in a terminal state, so
    // every surface built on the runs endpoint — the history strip below, the
    // roster's run counts, the dashboard — is stale until this fires.
    let finished = false;

    for (const ev of newEvents) {
      const payload = (ev.payload ?? {}) as Record<string, unknown>;
      if (ev.type === "message.delta") {
        const d = typeof payload.delta === "string" ? payload.delta : "";
        if (!d) continue;
        setTurns((prev) =>
          prev.map((t) =>
            t.id === pendingId
              ? { ...t, content: t.content + d, activity: null }
              : t,
          ),
        );
      } else if (ev.type === "message.created") {
        // A step that produced tool calls isn't the final answer — its
        // streamed preamble text (if any) doesn't belong in the reply.
        const toolCalls = payload.tool_calls;
        if (Array.isArray(toolCalls) && toolCalls.length > 0) {
          setTurns((prev) =>
            prev.map((t) => (t.id === pendingId ? { ...t, content: "" } : t)),
          );
        }
      } else if (ev.type === "tool.called") {
        const toolName =
          typeof payload.tool === "string" ? payload.tool : "a tool";
        const label = TOOL_LABELS[toolName] ?? toolName;
        setTurns((prev) =>
          prev.map((t) =>
            t.id === pendingId ? { ...t, activity: `Using ${label}…` } : t,
          ),
        );
      } else if (ev.type === "tool.completed") {
        setTurns((prev) =>
          prev.map((t) => (t.id === pendingId ? { ...t, activity: null } : t)),
        );
      } else if (ev.type === "run.completed") {
        const output = typeof payload.output === "string" ? payload.output : "";
        const tokensOut =
          typeof payload.tokens_out === "number"
            ? payload.tokens_out
            : undefined;
        setTurns((prev) =>
          prev.map((t) =>
            t.id === pendingId
              ? {
                  ...t,
                  status: undefined,
                  content: output || t.content || "(no output)",
                  tokensOut,
                  activity: null,
                }
              : t,
          ),
        );
        setRunEnd(Date.now());
        setActiveRunId(null);
        finished = true;
      } else if (ev.type === "run.failed") {
        const err =
          typeof payload.error === "string" ? payload.error : "run failed";
        setTurns((prev) =>
          prev.map((t) =>
            t.id === pendingId
              ? { ...t, status: "error", content: err, activity: null }
              : t,
          ),
        );
        setRunEnd(Date.now());
        setActiveRunId(null);
        finished = true;
      } else if (ev.type === "run.cancelled") {
        setTurns((prev) =>
          prev.map((t) =>
            t.id === pendingId
              ? {
                  ...t,
                  status: "error",
                  content: t.content || "Stopped.",
                  activity: null,
                }
              : t,
          ),
        );
        setRunEnd(Date.now());
        setActiveRunId(null);
        finished = true;
      }
    }

    if (finished) void qc.invalidateQueries({ queryKey: ["runs"] });
  }, [stream.events, activeRunId, qc]);

  const autosize = (): void => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  const busy = run.isPending || tryTemplate.isPending || activeRunId !== null;

  // Edit a past user message: drop it and everything after it, then reload
  // the composer with its text so the user can tweak and resend.
  const editUserTurn = (id: number): void => {
    if (busy) return;
    const index = turns.findIndex((t) => t.id === id);
    const target = turns[index];
    if (target === undefined) return;
    setInput(target.content);
    setTurns((prev) => prev.slice(0, index));
    requestAnimationFrame(() => {
      autosize();
      taRef.current?.focus();
    });
  };

  /** Everything a fresh run resets, in one place so the two callers agree. */
  const armRun = (assistantId: number): void => {
    pendingIdRef.current = assistantId;
    processedRef.current = 0;
    tapeIdRef.current = 0;
    setTape([]);
    setTelemetry(NO_TELEMETRY);
    setRunStart(Date.now());
    setRunEnd(null);
    setNow(Date.now());
  };

  const launchRun = (
    userText: string,
    history: ChatTurn[],
    assistantId: number,
  ): void => {
    if (subject === null) return;
    const mutate = subject.kind === "agent" ? run.mutate : tryTemplate.mutate;
    const targetId =
      subject.kind === "agent" ? subject.agent.id : subject.template.id;
    mutate(
      { id: targetId, input: userText, history },
      {
        onSuccess: (data) => setActiveRunId(data.run_id),
        onError: (err) => {
          setRunEnd(Date.now());
          setTurns((prev) =>
            prev.map((t) =>
              t.id === assistantId
                ? { ...t, status: "error", content: err.message }
                : t,
            ),
          );
        },
      },
    );
  };

  const send = (): void => {
    if (subject === null) return;
    const text = input.trim();
    if (!text || busy) return;

    // History = every completed (non-pending, non-error) turn so far.
    const priorTurns: ChatTurn[] = turns
      .filter((t) => t.status === undefined && t.content)
      .map((t) => ({ role: t.role, content: t.content }));

    const assistantId = nextId();
    armRun(assistantId);
    const at = Date.now();
    setTurns((prev) => [
      ...prev,
      { id: nextId(), role: "user", content: text, at },
      {
        id: assistantId,
        role: "assistant",
        content: "",
        at,
        status: "pending",
      },
    ]);
    setInput("");
    requestAnimationFrame(autosize);

    // Kick off the run — it executes in the background and streams its
    // reply back over the WebSocket the effect above listens to.
    launchRun(text, priorTurns, assistantId);
  };

  // Re-run the user turn preceding this assistant reply with a fresh
  // completion. Drops the old reply (and anything after it, matching the
  // edit-and-resend branch/replay behaviour) rather than appending a copy.
  const regenerate = (assistantId: number): void => {
    if (subject === null || busy) return;
    const idx = turns.findIndex((t) => t.id === assistantId);
    if (idx === -1) return;
    let userIdx = idx - 1;
    while (userIdx >= 0 && turns[userIdx]?.role !== "user") userIdx -= 1;
    if (userIdx < 0) return;
    const userText = turns[userIdx]?.content;
    if (userText === undefined) return;

    const priorTurns: ChatTurn[] = turns
      .slice(0, userIdx)
      .filter((t) => t.status === undefined && t.content)
      .map((t) => ({ role: t.role, content: t.content }));

    const newAssistantId = nextId();
    armRun(newAssistantId);
    setTurns((prev) => [
      ...prev.slice(0, idx),
      {
        id: newAssistantId,
        role: "assistant",
        content: "",
        at: Date.now(),
        status: "pending",
      },
    ]);

    launchRun(userText, priorTurns, newAssistantId);
  };

  const exportConversation = (): void => {
    const lines = turns
      .filter((t) => t.content && t.status !== "error")
      .map(
        (t) =>
          `**${t.role === "user" ? "You" : (name ?? "Agent")}:**\n\n${t.content}`,
      );
    if (lines.length === 0) return;
    const text = lines.join("\n\n---\n\n");
    const blob = new Blob([text], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(name ?? "conversation").toLowerCase().replace(/\s+/g, "-")}-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const stop = (): void => {
    if (activeRunId === null) return;
    cancelRun.mutate(activeRunId, {
      // A cancel can legitimately fail (409 run_not_cancellable for a run
      // owned by a previous backend process). Say so on the pending turn
      // instead of silently doing nothing.
      onError: (err) =>
        setTurns((prev) =>
          prev.map((t) =>
            t.status === "pending"
              ? { ...t, status: "error", content: err.message, activity: null }
              : t,
          ),
        ),
    });
  };

  const last = turns[turns.length - 1];
  const status: Status =
    busy || stream.connected
      ? "running"
      : last?.status === "error"
        ? "failed"
        : turns.length > 0
          ? "ok"
          : "idle";

  const elapsedMs = runStart === null ? null : (runEnd ?? now) - runStart;

  const transcript = (
    <Pane
      flush
      blank={false}
      title="transcript"
      meta={
        turns.length === 0
          ? "empty"
          : `${turns.length} turn${turns.length === 1 ? "" : "s"}`
      }
      bodyClassName="flex flex-col overflow-auto"
    >
      {turns.length === 0 ? (
        subject === null ? null : (
          <Briefing subject={subject} />
        )
      ) : (
        <div className="flex min-h-full flex-col">
          {turns.map((t) => (
            <TranscriptRow
              key={t.id}
              turn={t}
              busy={busy}
              onEdit={editUserTurn}
              onRegenerate={regenerate}
            />
          ))}
          <div ref={bottomRef} />
          <Blanking />
        </div>
      )}
    </Pane>
  );

  const telemetryPane = (
    <Pane
      flush
      title="telemetry"
      meta={stream.error !== null ? "stream lost" : status}
      blank={false}
      bodyClassName="flex flex-col overflow-hidden"
    >
      <div className="shrink-0 px-3 py-2">
        <ReadoutGroup animateKey={activeRunId ?? runEnd ?? "idle"}>
          {/*
            Counters spring to their new value rather than swapping to it: a
            run's telemetry is the one place in the app where numbers change
            while the operator is watching, and the settle is what says the
            model just spent something. Elapsed is deliberately left plain —
            it reticks every frame, and springing a clock reads as lag.
          */}
          <Readout label="tokens in">
            <CountUp value={telemetry.tokensIn} />
          </Readout>
          <Readout label="tokens out">
            <CountUp value={telemetry.tokensOut} />
          </Readout>
          <Readout label="llm calls">
            <CountUp value={telemetry.llmCalls} />
          </Readout>
          <Readout label="llm time">
            <CountUp value={telemetry.llmMs} format={durationOrDash} />
          </Readout>
          <Readout label="tool calls">
            <CountUp value={telemetry.toolCalls} />
          </Readout>
          <Readout label="tool time">
            <CountUp value={telemetry.toolMs} format={durationOrDash} />
          </Readout>
          <Readout label="elapsed">
            {elapsedMs === null ? "—" : duration(elapsedMs)}
          </Readout>
        </ReadoutGroup>
      </div>

      <div className="flex min-h-0 flex-1 flex-col border-t border-faint">
        <div className="flex h-6 shrink-0 items-center justify-between border-b border-faint bg-panel px-2.5">
          <PaneTitle>event tape</PaneTitle>
          <span className="font-mono text-[10px] tabular-nums text-metadata">
            {tape.length}
          </span>
        </div>
        {tape.length === 0 ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <p className="px-2.5 py-1.5 font-mono text-[11px] text-metadata">
              {activeRunId === null
                ? "no run on this console yet"
                : "waiting for the first event"}
            </p>
            <Blanking />
          </div>
        ) : (
          <Tape tailKey={tape.length}>
            {tape.map((e) => (
              <TapeRow
                key={e.id}
                time={shortClock(e.at)}
                phase={e.phase}
                tone={e.tone}
                figure={e.figure}
              >
                {e.text}
              </TapeRow>
            ))}
          </Tape>
        )}
      </div>

      {subject?.kind === "agent" ? (
        <div className="flex max-h-[36%] min-h-0 shrink-0 flex-col border-t border-faint">
          <div className="flex h-6 shrink-0 items-center justify-between border-b border-faint bg-panel px-2.5">
            <PaneTitle>earlier runs</PaneTitle>
            <span className="font-mono text-[10px] tabular-nums text-metadata">
              {history.data?.length ?? 0}
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            {history.isPending ? (
              <p className="px-2.5 py-1.5 font-mono text-[11px] text-metadata">
                loading
              </p>
            ) : history.data === undefined || history.data.length === 0 ? (
              <p className="px-2.5 py-1.5 font-mono text-[11px] text-metadata">
                this agent has not run before
              </p>
            ) : (
              history.data.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRun(r)}
                  className="flex w-full items-baseline gap-2 border-b border-faint/40 px-2.5 py-1 text-left font-mono text-[11px] hover:bg-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <StatusMark status={runStatus(r)} />
                  <span className="w-[52px] shrink-0 tabular-nums text-metadata">
                    {shortClock(new Date(r.created_at).getTime())}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-secondary">
                    {typeof r.input.text === "string" && r.input.text !== ""
                      ? r.input.text
                      : "(empty)"}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </Pane>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
        <DialogContent
          aria-describedby={undefined}
          className="flex h-[92dvh] max-h-[92dvh] w-[calc(100vw_-_3rem)] max-w-[1400px] flex-col gap-0 overflow-hidden bg-canvas p-0"
        >
          {/* The dialog's own close button is absolutely positioned at
              right-4/top-4; the header reserves that column with pr-12. */}
          <header className="flex h-8 shrink-0 items-center gap-2.5 border-b border-faint bg-panel px-3 pr-12">
            <StatusMark status={status} />
            <DialogTitle className="truncate font-mono text-[11px] font-normal uppercase tracking-[0.1em] text-foreground">
              {name ?? "agent"}
            </DialogTitle>
            <span className="min-w-0 truncate font-mono text-[10px] text-metadata">
              {role}
            </span>
            {subject?.kind === "template" ? (
              <span className="shrink-0 border border-faint px-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-accent-text">
                preview
              </span>
            ) : null}
            <span className="flex-1" />
            {activeRunId !== null ? (
              <ToolButton
                onClick={stop}
                disabled={cancelRun.isPending}
                aria-label="Stop generating"
              >
                <Square className="size-2.5" strokeWidth={2} /> stop
              </ToolButton>
            ) : null}
            <ToolButton
              onClick={exportConversation}
              disabled={turns.length === 0}
              aria-label="Export conversation"
            >
              <Download className="size-2.5" strokeWidth={1.75} /> export
            </ToolButton>
          </header>

          <div className="min-h-0 flex-1">
            <Split
              storageKey="run-console"
              defaultRatio={0.64}
              label="Transcript and run telemetry"
              first={transcript}
              second={telemetryPane}
            />
          </div>

          <div className="flex shrink-0 items-end gap-2 border-t border-faint bg-panel px-3 py-2 focus-within:border-accent/40">
            <span className="shrink-0 pb-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-metadata">
              msg
            </span>
            <textarea
              ref={taRef}
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                autosize();
              }}
              onKeyDown={onKeyDown}
              placeholder={
                busy ? "running…" : "type, then Enter — Shift+Enter for a line"
              }
              className="max-h-40 flex-1 resize-none bg-transparent py-1 text-[13px] leading-relaxed outline-none placeholder:text-metadata"
            />
            <ToolButton
              onClick={send}
              disabled={busy || input.trim().length === 0}
              aria-label="Send message"
              className="border-accent/50 text-accent-text hover:bg-accent hover:text-accent-foreground"
            >
              <ArrowUp className="size-2.5" strokeWidth={2.25} /> send
            </ToolButton>
          </div>
        </DialogContent>
      </Dialog>

      <RunDialog run={selectedRun} onClose={() => setSelectedRun(null)} />
    </>
  );
}

function runStatus(r: RunRead): Status {
  switch (r.status) {
    case "completed":
      return "ok";
    case "failed":
      return "failed";
    case "running":
      return "running";
    case "cancelled":
      return "cancelled";
    default:
      return "queued";
  }
}

/**
 * What the transcript shows before the first message.
 *
 * The old console spent 600px of empty surface on "Send a message to {name}."
 * Everything here is already loaded — it is the subject the console was opened
 * with — so the pane can report what this agent actually is while it waits.
 */
function Briefing({ subject }: { subject: ConsoleSubject }): React.ReactElement {
  const isAgent = subject.kind === "agent";
  const tools = isAgent ? subject.agent.tools : subject.template.tools;
  const goals = isAgent ? subject.agent.goals : subject.template.goals;
  const instructions = isAgent
    ? subject.agent.instructions
    : subject.template.instructions;
  const llm = isAgent ? subject.agent.llm_config : {};
  const memory = isAgent ? subject.agent.memory_config : {};
  const memoryOn = memory["enabled"] === true;

  return (
    <div className="space-y-5 p-4">
      <ReadoutGroup animateKey={isAgent ? subject.agent.id : subject.template.id}>
        <Readout label="role" mono={false}>
          {isAgent ? subject.agent.role : subject.template.role}
        </Readout>
        {isAgent ? (
          <>
            <Readout label="provider">{str(llm, "provider") ?? "default"}</Readout>
            <Readout label="model">{str(llm, "model") ?? "default"}</Readout>
            <Readout label="memory">{memoryOn ? "on" : "off"}</Readout>
          </>
        ) : (
          <>
            <Readout label="category">{subject.template.category}</Readout>
            <Readout label="min tier">{subject.template.min_tier}</Readout>
            <Readout label="model tier">{subject.template.model_tier}</Readout>
            <Readout label="saves">nothing — preview only</Readout>
          </>
        )}
      </ReadoutGroup>

      <PaneSection label="tools" meta={String(tools.length)}>
        {tools.length === 0 ? (
          <p className="py-1 font-mono text-[11px] text-metadata">
            none granted — this agent can only answer from the model
          </p>
        ) : (
          <ul className="flex flex-wrap gap-1 pt-0.5">
            {tools.map((t) => (
              <li
                key={t}
                className="border border-faint px-1.5 py-0.5 font-mono text-[11px] text-accent-text"
              >
                {t}
              </li>
            ))}
          </ul>
        )}
      </PaneSection>

      {goals.trim() !== "" ? (
        <PaneSection label="goals">
          <p className="whitespace-pre-wrap pt-0.5 text-xs leading-relaxed text-secondary">
            {goals}
          </p>
        </PaneSection>
      ) : null}

      {instructions.trim() !== "" ? (
        <PaneSection label="instructions">
          <p className="whitespace-pre-wrap pt-0.5 text-xs leading-relaxed text-secondary">
            {instructions}
          </p>
        </PaneSection>
      ) : null}
    </div>
  );
}

/**
 * One turn as a row on the transcript grid: time, role, body, actions.
 *
 * Not a bubble. Bubbles put the two speakers on different horizontal axes,
 * which costs half the width and makes a long tool-driven exchange impossible
 * to scan; a column-aligned log reads the same way the event tape beside it
 * does, which is the point of putting them on one surface.
 */
function TranscriptRow({
  turn,
  busy,
  onEdit,
  onRegenerate,
}: {
  turn: Turn;
  busy: boolean;
  onEdit: (id: number) => void;
  onRegenerate: (id: number) => void;
}): React.ReactElement {
  const isUser = turn.role === "user";
  const [copied, setCopied] = React.useState(false);
  const canAct = turn.status !== "error" && turn.content.length > 0;
  const streaming = turn.status === "pending";

  const copy = (): void => {
    void navigator.clipboard.writeText(turn.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div
      className={cn(
        "group flex gap-3 border-b border-faint/40 px-3 py-2",
        isUser && "bg-panel/50",
      )}
    >
      <span className="w-[52px] shrink-0 pt-[3px] font-mono text-[10px] tabular-nums text-metadata">
        {clock(turn.at)}
      </span>
      <span
        className={cn(
          "w-[38px] shrink-0 pt-[3px] font-mono text-[10px] uppercase tracking-[0.08em]",
          isUser ? "text-accent-text" : "text-metadata",
        )}
      >
        {isUser ? "you" : "agent"}
      </span>
      <div
        className={cn(
          "min-w-0 flex-1 text-[13px] leading-relaxed",
          turn.status === "error" ? "text-destructive" : "text-foreground",
        )}
      >
        {streaming && turn.content.length === 0 ? (
          <span className="font-mono text-[11px] text-metadata">
            {turn.activity ?? "thinking"}
            <Caret />
          </span>
        ) : turn.status === "error" || isUser ? (
          <span className="whitespace-pre-wrap break-words">
            {turn.content}
          </span>
        ) : (
          <>
            <MarkdownContent content={turn.content} />
            {streaming ? <Caret /> : null}
          </>
        )}
      </div>
      <div className="flex w-[56px] shrink-0 items-start justify-end gap-1 pt-[2px]">
        {turn.tokensOut !== undefined && turn.tokensOut > 0 ? (
          <span className="font-mono text-[10px] tabular-nums text-metadata group-hover:hidden">
            {turn.tokensOut}
          </span>
        ) : null}
        {canAct ? (
          <div className="hidden items-center gap-0.5 group-hover:flex">
            <button
              type="button"
              onClick={copy}
              aria-label="Copy message"
              title="Copy"
              className="p-1 text-metadata hover:bg-hover hover:text-foreground"
            >
              {copied ? (
                <Check className="size-3" strokeWidth={2} />
              ) : (
                <Copy className="size-3" strokeWidth={1.75} />
              )}
            </button>
            {isUser ? (
              <button
                type="button"
                onClick={() => onEdit(turn.id)}
                disabled={busy}
                aria-label="Edit message"
                title="Edit"
                className="p-1 text-metadata hover:bg-hover hover:text-foreground disabled:opacity-40"
              >
                <Pencil className="size-3" strokeWidth={1.75} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onRegenerate(turn.id)}
                disabled={busy}
                aria-label="Regenerate response"
                title="Regenerate"
                className="p-1 text-metadata hover:bg-hover hover:text-foreground disabled:opacity-40"
              >
                <RotateCw className="size-3" strokeWidth={1.75} />
              </button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The block cursor on a turn that is still being written. */
function Caret(): React.ReactElement {
  return (
    <span
      aria-hidden
      className="ml-0.5 inline-block h-[11px] w-[5px] translate-y-[1px] animate-pulse-mark bg-accent align-baseline"
    />
  );
}
