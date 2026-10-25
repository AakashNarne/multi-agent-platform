"use client";

import * as React from "react";
import { animate, stagger } from "animejs";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { MarkdownContent } from "@/components/agents/markdown-content";
import { RunDialog } from "@/components/runs/run-dialog";
import { Readout, ReadoutGroup } from "@/components/panel/readout";
import { type Status } from "@/components/runs/run-status";
import { Tape, TapeRow } from "@/components/panel/tape";
import { StatusChip } from "@/components/instrument/status-chip";
import { identityColor, monogram } from "@/components/instrument/identity";
import { useAnimeScope } from "@/lib/motion";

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

import s from "./run-console.module.css";

/**
 * The run console.
 *
 * An agent turn is not a text message, it is a run — it consumes tokens,
 * calls tools, takes measurable time, and can fail. So the surface is a
 * reading column (stone, 68ch, ruled turns) with an instrument rail beside it
 * (charcoal, the thing you watch): the run's live readouts, earlier runs and
 * the raw event tape. Tool calls are printed inline in the agent's turn as
 * compact readouts, each with its result folded into a <details>.
 *
 * It keeps the Radix `Dialog` underneath. Focus trap, Esc, overlay dismissal
 * and focus restoration are all load-bearing.
 *
 * TELEMETRY IS LOCAL, NOT DERIVED FROM THE LIVE STREAM. `useRunEventStream`
 * empties its event log the moment its run id goes null, which is exactly when
 * a run finishes — reading the counters straight off it would blank the rail
 * at the instant the operator wants to read it. So the events are accumulated
 * into local state as they arrive and cleared only when the next run starts.
 */

/** Plain-English names for tool ids, for the live line and hover titles. */
const TOOL_LABELS: Record<string, string> = {
  web_search: "Web search",
  http_fetch: "Fetch a web page",
  file_read: "Read files",
  file_write: "Write files",
  python_exec: "Run Python code",
  sql_query: "Query the database",
  mcp: "External tool",
  mcp_call: "External tool",
};

/** Chat with a saved agent, or try a pre-built template without installing it. */
export type ConsoleSubject =
  | { kind: "agent"; agent: AgentRead }
  | { kind: "template"; template: AgentTemplate };

interface RunConsoleProps {
  subject: ConsoleSubject | null;
  onClose: () => void;
}

type ToolState = "requested" | "running" | "ok" | "failed";

interface ToolCallRecord {
  key: number;
  callId: string | null;
  name: string;
  args: unknown;
  state: ToolState;
  result: string | null;
  ms: number | null;
}

interface Turn {
  id: number;
  role: "user" | "assistant";
  content: string;
  /** Epoch ms, for the turn's time stamp. */
  at: number;
  status?: "pending" | "error" | "stopped";
  tokensOut?: number;
  /** What the agent is doing right now, e.g. "Using Web search" — cleared
   * once real reply text starts streaming. */
  activity?: string | null;
  /** Tool calls the agent made while producing this turn. */
  tools?: ToolCallRecord[];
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

function runClock(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay
    ? clock(d.getTime())
    : d.toLocaleDateString([], { day: "numeric", month: "short" });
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

function duration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const m = Math.floor(ms / 60_000);
  const sec = Math.round((ms % 60_000) / 1000);
  return `${m}m ${String(sec).padStart(2, "0")}s`;
}

function count(n: number): string {
  return n.toLocaleString();
}

/** One-line summary of a tool call's arguments: the values, not the JSON. */
function argsSummary(args: unknown): string {
  if (args === undefined || args === null) return "";
  if (typeof args !== "object") return preview(String(args), 80);
  const values = Object.values(args as Record<string, unknown>).map((v) =>
    typeof v === "string" ? v : JSON.stringify(v),
  );
  return preview(values.join(" · "), 80);
}

function prettyArgs(args: unknown): string {
  if (args === undefined) return "(none)";
  try {
    return JSON.stringify(args, null, 2);
  } catch {
    return String(args);
  }
}

function idStyle(color: string): React.CSSProperties {
  return { ["--id" as string]: color } as React.CSSProperties;
}

/** The runtime reports a provider failure as a *completed* run whose output
 * is "[openai error] …". That is not a reply, so it is shown as an error. */
const MODEL_ERROR = /^\s*\[[a-z0-9_ -]+ error\]/i;

/**
 * Turn a raw server/transport error into something a person can act on.
 * The raw text is still shown, folded, for anyone who needs it.
 */
function describeError(raw: string): { title: string; advice: string } {
  if (/already has a run in progress|agent_busy|\b409\b/i.test(raw)) {
    return {
      title: "This agent is already busy",
      advice:
        "It is still working on an earlier request — perhaps a scheduled run or another window. Wait for that run to finish, or stop it on the Runs page, then send again.",
    };
  }
  if (/not currently executing|not_cancellable|cannot be cancel/i.test(raw)) {
    return {
      title: "This run can't be stopped from here",
      advice:
        "It was started before the server last restarted, so it will finish or time out on its own. You can send a new message once it does.",
    };
  }
  if (MODEL_ERROR.test(raw) || /connection error|model not found/i.test(raw)) {
    return {
      title: "Couldn't reach the AI model",
      advice:
        "The agent's model provider didn't answer. Check that your model is running (for a local model, that Ollama is open and has the model downloaded), then try again.",
    };
  }
  if (/failed to fetch|networkerror|load failed|econnrefused|network/i.test(raw)) {
    return {
      title: "Couldn't reach the app's server",
      advice:
        "The local backend isn't answering. Check that it is running, then try again.",
    };
  }
  if (/time ?out|timed out/i.test(raw)) {
    return {
      title: "The agent took too long",
      advice:
        "The model or one of its tools didn't answer in time. Try again, or ask for something smaller.",
    };
  }
  return {
    title: "The agent couldn't finish this reply",
    advice:
      "Try again. If it keeps happening, open the run under Earlier runs to see which step went wrong.",
  };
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
  const subjectId =
    subject?.kind === "agent" ? subject.agent.id : (subject?.template.id ?? "");
  const color = identityColor(subjectId);
  const mark = monogram(name ?? "Agent");

  const [turns, setTurns] = React.useState<Turn[]>([]);
  const [input, setInput] = React.useState("");
  const [activeRunId, setActiveRunId] = React.useState<string | null>(null);
  const [tape, setTape] = React.useState<TapeEntry[]>([]);
  const [telemetry, setTelemetry] = React.useState<Telemetry>(NO_TELEMETRY);
  const [runStart, setRunStart] = React.useState<number | null>(null);
  const [runEnd, setRunEnd] = React.useState<number | null>(null);
  const [now, setNow] = React.useState(() => Date.now());
  const [selectedRun, setSelectedRun] = React.useState<RunRead | null>(null);
  const [railOpen, setRailOpen] = React.useState(false);
  const idRef = React.useRef(0);
  const tapeIdRef = React.useRef(0);
  const toolKeyRef = React.useRef(0);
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
  // The history is a column of the console, so it loads with it. TanStack
  // dedupes it against My agents' identical query.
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
      toolKeyRef.current = 0;
      pendingIdRef.current = null;
      processedRef.current = 0;
      setActiveRunId(null);
      setTape([]);
      setTelemetry(NO_TELEMETRY);
      setRunStart(null);
      setRunEnd(null);
      setSelectedRun(null);
      setRailOpen(false);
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

  // Apply live run events (streamed reply tokens, tool calls, completion,
  // failure) onto the pending assistant turn as they arrive over the
  // WebSocket, and fold the same events into the tape and the counters.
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

    const patch = (fn: (t: Turn) => Turn): void =>
      setTurns((prev) => prev.map((t) => (t.id === pendingId ? fn(t) : t)));
    const nextToolKey = (): number => {
      toolKeyRef.current += 1;
      return toolKeyRef.current;
    };

    // The run row this console just produced is now in a terminal state, so
    // every surface built on the runs endpoint is stale until this fires.
    let finished = false;

    for (const ev of newEvents) {
      const payload = (ev.payload ?? {}) as Record<string, unknown>;
      if (ev.type === "message.delta") {
        const d = typeof payload.delta === "string" ? payload.delta : "";
        if (!d) continue;
        patch((t) => ({ ...t, content: t.content + d, activity: null }));
      } else if (ev.type === "message.created") {
        const msgRole = str(payload, "role");
        const toolCalls = payload.tool_calls;
        if (msgRole === "assistant" && Array.isArray(toolCalls) && toolCalls.length > 0) {
          // A step that produced tool calls isn't the final answer — its
          // streamed preamble text (if any) doesn't belong in the reply. Its
          // calls are recorded so the readouts can show what was asked.
          const requested: ToolCallRecord[] = toolCalls
            .filter((c): c is Record<string, unknown> => typeof c === "object" && c !== null)
            .map((c) => ({
              key: nextToolKey(),
              callId: str(c, "id"),
              name: str(c, "name") ?? "tool",
              args: c["arguments"],
              state: "requested",
              result: null,
              ms: null,
            }));
          patch((t) => ({
            ...t,
            content: "",
            tools: [...(t.tools ?? []), ...requested],
          }));
        } else if (msgRole === "tool") {
          const callId = str(payload, "tool_call_id");
          const content = typeof payload.content === "string" ? payload.content : "";
          patch((t) => {
            const tools = [...(t.tools ?? [])];
            let i = callId === null ? -1 : tools.findIndex((r) => r.callId === callId);
            if (i === -1) i = tools.findIndex((r) => r.result === null);
            const hit = tools[i];
            if (hit !== undefined) tools[i] = { ...hit, result: content };
            return { ...t, tools };
          });
        }
      } else if (ev.type === "tool.called") {
        const toolName = str(payload, "tool") ?? "tool";
        const label = TOOL_LABELS[toolName] ?? toolName;
        // Drawn outside the updater: React may replay it (StrictMode).
        const fallbackKey = nextToolKey();
        patch((t) => {
          const tools = [...(t.tools ?? [])];
          const i = tools.findIndex(
            (r) => r.name === toolName && r.state === "requested",
          );
          const hit = tools[i];
          if (hit !== undefined) {
            tools[i] = { ...hit, state: "running" };
          } else {
            tools.push({
              key: fallbackKey,
              callId: null,
              name: toolName,
              args: payload["arguments"],
              state: "running",
              result: null,
              ms: null,
            });
          }
          return { ...t, tools, activity: `Using ${label}` };
        });
      } else if (ev.type === "tool.completed") {
        const toolName = str(payload, "tool") ?? "tool";
        const ok = payload["ok"] !== false;
        const ms = num(payload, "latency_ms");
        patch((t) => {
          const tools = [...(t.tools ?? [])];
          // Results are persisted before tool.completed fires, so prefer the
          // call that already has its result; fall back to any open call.
          let i = tools.findIndex(
            (r) =>
              r.name === toolName &&
              (r.state === "running" || r.state === "requested") &&
              r.result !== null,
          );
          if (i === -1)
            i = tools.findIndex(
              (r) =>
                r.name === toolName &&
                (r.state === "running" || r.state === "requested"),
            );
          const hit = tools[i];
          if (hit !== undefined) tools[i] = { ...hit, state: ok ? "ok" : "failed", ms };
          return { ...t, tools, activity: null };
        });
      } else if (ev.type === "run.completed") {
        const output = typeof payload.output === "string" ? payload.output : "";
        const tokensOut =
          typeof payload.tokens_out === "number"
            ? payload.tokens_out
            : undefined;
        patch((t) => ({
          ...t,
          status: MODEL_ERROR.test(output) ? "error" : undefined,
          content: output || t.content || "(The agent finished without writing a reply.)",
          tokensOut,
          activity: null,
        }));
        setRunEnd(Date.now());
        setActiveRunId(null);
        finished = true;
      } else if (ev.type === "run.failed") {
        const err =
          typeof payload.error === "string" ? payload.error : "run failed";
        patch((t) => ({ ...t, status: "error", content: err, activity: null }));
        setRunEnd(Date.now());
        setActiveRunId(null);
        finished = true;
      } else if (ev.type === "run.cancelled") {
        patch((t) => ({ ...t, status: "stopped", activity: null }));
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
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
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
    const userId = nextId();
    armRun(assistantId);
    const at = Date.now();
    setTurns((prev) => [
      ...prev,
      { id: userId, role: "user", content: text, at },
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
  // completion. Drops the old reply (and anything after it) rather than
  // appending a copy.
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
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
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

  const pick = (text: string): void => {
    setInput(text);
    requestAnimationFrame(() => {
      autosize();
      taRef.current?.focus();
    });
  };

  const last = turns[turns.length - 1];
  const status: Status =
    busy || stream.connected
      ? "running"
      : last?.status === "error"
        ? "failed"
        : last?.status === "stopped"
          ? "cancelled"
          : turns.length > 0
            ? "ok"
            : "idle";

  const elapsedMs = runStart === null ? null : (runEnd ?? now) - runStart;
  const step = telemetry.llmCalls + 1;
  const hasExportable = turns.some((t) => t.content && t.status !== "error");

  const liveWord =
    status === "running"
      ? "Working"
      : status === "failed"
        ? "Didn't finish"
        : status === "cancelled"
          ? "Stopped"
          : status === "ok"
            ? "Finished"
            : "No run yet";

  const rail = (
    <aside
      className={s.rail}
      data-ground="charcoal"
      data-open={railOpen}
      aria-label="Run details"
    >
      <section className={s.railSection}>
        <div className={s.railHead}>
          <h3 className={s.railTitle}>This run</h3>
          {stream.error !== null && activeRunId !== null ? (
            <span className={s.railWarn}>Live updates dropped, reconnecting</span>
          ) : null}
        </div>
        <div className={s.liveReadout} data-status={status}>
          <span className={s.liveMark} aria-hidden="true" />
          <span className={s.liveWord}>{liveWord}</span>
          <span className={s.liveFigure}>
            {status === "running"
              ? `step ${step} · ${elapsedMs === null ? "0.0s" : duration(elapsedMs)}`
              : elapsedMs === null
                ? "—"
                : duration(elapsedMs)}
          </span>
        </div>
        <ReadoutGroup>
          <Readout label="Tokens in" mono>
            {count(telemetry.tokensIn)}
          </Readout>
          <Readout label="Tokens out" mono>
            {count(telemetry.tokensOut)}
          </Readout>
          <Readout label="Model calls" mono>
            {telemetry.llmCalls}
          </Readout>
          <Readout label="Model time" mono>
            {telemetry.llmMs === 0 ? "—" : duration(telemetry.llmMs)}
          </Readout>
          <Readout label="Tool calls" mono>
            {telemetry.toolCalls}
          </Readout>
          <Readout label="Tool time" mono>
            {telemetry.toolMs === 0 ? "—" : duration(telemetry.toolMs)}
          </Readout>
          <Readout label="Elapsed" mono>
            {elapsedMs === null ? "—" : duration(elapsedMs)}
          </Readout>
        </ReadoutGroup>
      </section>

      {subject?.kind === "agent" ? (
        <section className={s.railSection}>
          <div className={s.railHead}>
            <h3 className={s.railTitle}>Earlier runs</h3>
            <span className={s.railCount}>{history.data?.length ?? 0}</span>
          </div>
          {history.isPending ? (
            <div className={s.runSkeleton}>
              <Skeleton />
              <Skeleton />
              <Skeleton />
            </div>
          ) : history.isError ? (
            <p className={s.railEmpty}>
              Couldn&rsquo;t load earlier runs. Close and reopen the console to try again.
            </p>
          ) : history.data.length === 0 ? (
            <p className={s.railEmpty}>
              This agent hasn&rsquo;t run before. Its runs will be listed here.
            </p>
          ) : (
            <ul className={s.runs}>
              {history.data.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className={s.runRow}
                    onClick={() => setSelectedRun(r)}
                  >
                    <StatusChip status={runStatus(r)} className={s.runChip} />
                    <span className={s.runInput}>
                      {typeof r.input.text === "string" && r.input.text !== ""
                        ? r.input.text
                        : "(no message)"}
                    </span>
                    <span className={s.runTime}>{runClock(r.created_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <details className={s.tapeFold}>
        <summary className={s.tapeSummary}>
          <Chevron />
          <span>Event log</span>
          <span className={s.railCount}>{tape.length}</span>
        </summary>
        {tape.length === 0 ? (
          <p className={s.railEmpty}>
            {activeRunId === null
              ? "Every step of the next run is logged here."
              : "Waiting for the first event."}
          </p>
        ) : (
          <Tape tailKey={tape.length}>
            {tape.map((e) => (
              <TapeRow
                key={e.id}
                time={shortClock(e.at)}
                phase={e.phase}
                figure={e.figure}
                tone={e.tone}
              >
                {e.text}
              </TapeRow>
            ))}
          </Tape>
        )}
      </details>
    </aside>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
        <DialogContent aria-describedby={undefined} className={s.console}>
          <header className={s.head}>
            <span className={s.headMark} style={idStyle(color)} aria-hidden="true">
              {mark}
            </span>
            <div className={s.headText}>
              <DialogTitle className={s.title}>{name ?? "Agent"}</DialogTitle>
              {role ? <p className={s.role}>{role}</p> : null}
            </div>
            <div className={s.headMeta}>
              {subject?.kind === "template" ? (
                <span className={s.preview}>Preview, nothing is saved</span>
              ) : null}
              <StatusChip status={status}>
                {status === "idle" ? "Ready" : undefined}
              </StatusChip>
              <Button
                variant="ghost"
                size="sm"
                className={s.railToggle}
                onClick={() => setRailOpen((v) => !v)}
                aria-expanded={railOpen}
              >
                <GaugeGlyph />
                {railOpen ? "Conversation" : "Run details"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={exportConversation}
                disabled={!hasExportable}
                aria-label="Export conversation"
                title="Download the conversation as a Markdown file"
              >
                <ExportGlyph />
                <span className={s.exportWord}>Export</span>
              </Button>
            </div>
          </header>

          <div className={s.log}>
            <div className={s.thread}>
              {turns.length === 0 ? (
                subject === null ? null : (
                  <Briefing
                    subject={subject}
                    color={color}
                    mark={mark}
                    onPick={pick}
                  />
                )
              ) : (
                turns.map((t) => (
                  <TranscriptRow
                    key={t.id}
                    turn={t}
                    busy={busy}
                    agentName={name ?? "Agent"}
                    color={color}
                    mark={mark}
                    live={
                      t.status === "pending"
                        ? { elapsedMs: elapsedMs ?? 0, step }
                        : null
                    }
                    onEdit={editUserTurn}
                    onRegenerate={regenerate}
                  />
                ))
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          {rail}

          <form
            className={s.composer}
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <div className={s.composerInner}>
              <label htmlFor="run-console-input" className="sr-only">
                Message {name ?? "the agent"}
              </label>
              <textarea
                id="run-console-input"
                ref={taRef}
                rows={1}
                className={s.input}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  autosize();
                }}
                onKeyDown={onKeyDown}
                placeholder={
                  busy
                    ? `${name ?? "The agent"} is working. Draft your next message; send it when this reply ends.`
                    : `Message ${name ?? "the agent"}`
                }
              />
              {busy ? (
                <Button
                  type="button"
                  variant="destructive"
                  className={s.sendButton}
                  onClick={stop}
                  disabled={activeRunId === null || cancelRun.isPending}
                  aria-label="Stop generating"
                >
                  <StopGlyph />
                  {cancelRun.isPending ? "Stopping" : "Stop"}
                </Button>
              ) : (
                <Button
                  type="submit"
                  variant="default"
                  className={s.sendButton}
                  disabled={input.trim().length === 0}
                  aria-label="Send message"
                >
                  Send
                  <SendGlyph />
                </Button>
              )}
            </div>
            <p className={s.hint}>
              <kbd>Enter</kbd> sends, <kbd>Shift</kbd> + <kbd>Enter</kbd> starts a new line
            </p>
          </form>

          <span className="sr-only" aria-live="polite">
            {status === "running" ? "" : liveWord === "No run yet" ? "" : liveWord}
          </span>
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

/** Starter prompts that fit what this agent can actually do. */
function suggestionsFor(tools: string[]): string[] {
  const out: string[] = [];
  if (tools.includes("http_fetch")) out.push("Summarise https://example.com");
  if (tools.includes("web_search"))
    out.push("Search the web for this week's AI news and summarise it");
  out.push("What can you help me with?");
  return out.slice(0, 3);
}

/**
 * What the transcript shows before the first message: who this agent is,
 * what it can use, and a couple of ways to start.
 */
function Briefing({
  subject,
  color,
  mark,
  onPick,
}: {
  subject: ConsoleSubject;
  color: string;
  mark: string;
  onPick: (text: string) => void;
}): React.ReactElement {
  const isAgent = subject.kind === "agent";
  const name = isAgent ? subject.agent.name : subject.template.name;
  const tools = isAgent ? subject.agent.tools : subject.template.tools;
  const goals = isAgent ? subject.agent.goals : subject.template.goals;
  const instructions = isAgent
    ? subject.agent.instructions
    : subject.template.instructions;
  const llm = isAgent ? subject.agent.llm_config : {};
  const memory = isAgent ? subject.agent.memory_config : {};
  const memoryOn = memory["enabled"] === true;

  const ref = useAnimeScope<HTMLDivElement>(({ reduced }) => {
    if (reduced || ref.current === null) return;
    animate(ref.current.querySelectorAll("[data-rise]"), {
      opacity: [0, 1],
      y: [8, 0],
      duration: 520,
      delay: stagger(50),
      ease: "out(4)",
    });
  }, []);

  return (
    <div className={s.brief} ref={ref}>
      <div className={s.briefHead} data-rise>
        <span className={s.briefMark} style={idStyle(color)} aria-hidden="true">
          {mark}
        </span>
        <div>
          <h3 className={s.briefTitle}>Ask {name} something</h3>
          {goals.trim() !== "" ? <p className={s.briefLede}>{goals}</p> : null}
        </div>
      </div>

      <div className={s.suggestions} data-rise>
        {suggestionsFor(tools).map((text) => (
          <button
            key={text}
            type="button"
            className={s.suggestion}
            onClick={() => onPick(text)}
          >
            <span>{text}</span>
            <ArrowGlyph />
          </button>
        ))}
      </div>

      <div className={s.briefFacts} data-rise>
        <ReadoutGroup>
          {isAgent ? (
            <>
              <Readout label="Model" mono>
                {str(llm, "model") ?? "App default"}
              </Readout>
              <Readout label="Provider" mono>
                {str(llm, "provider") ?? "App default"}
              </Readout>
              <Readout label="Memory">{memoryOn ? "On, remembers past runs" : "Off"}</Readout>
            </>
          ) : (
            <>
              <Readout label="Category">{subject.template.category}</Readout>
              <Readout label="Model tier" mono>
                {subject.template.model_tier}
              </Readout>
              <Readout label="Saves">Nothing, this is a preview</Readout>
            </>
          )}
          <Readout label="Tools">
            {tools.length === 0 ? (
              "None, answers from the model only"
            ) : (
              <span className={s.toolList}>
                {tools.map((t) => (
                  <span key={t} className={s.toolTag} title={TOOL_LABELS[t] ?? t}>
                    {t}
                  </span>
                ))}
              </span>
            )}
          </Readout>
        </ReadoutGroup>
      </div>

      {instructions.trim() !== "" ? (
        <details className={s.instructions} data-rise>
          <summary>
            <Chevron />
            Its instructions
          </summary>
          <p>{instructions}</p>
        </details>
      ) : null}
    </div>
  );
}

/**
 * One turn on the ruled transcript. Not a bubble: both speakers share one
 * reading axis. The agent's turns carry its identity monogram in the gutter;
 * yours carry a plain line-art mark, so the two are told apart by shape.
 */
function TranscriptRow({
  turn,
  busy,
  agentName,
  color,
  mark,
  live,
  onEdit,
  onRegenerate,
}: {
  turn: Turn;
  busy: boolean;
  agentName: string;
  color: string;
  mark: string;
  live: { elapsedMs: number; step: number } | null;
  onEdit: (id: number) => void;
  onRegenerate: (id: number) => void;
}): React.ReactElement {
  const isUser = turn.role === "user";
  const [copied, setCopied] = React.useState(false);
  const streaming = turn.status === "pending";
  const failed = turn.status === "error";
  const stopped = turn.status === "stopped";
  const canCopy = !failed && turn.content.length > 0 && !streaming;
  const tools = turn.tools ?? [];

  const ref = useAnimeScope<HTMLElement>(({ reduced }) => {
    if (reduced || ref.current === null) return;
    animate(ref.current, {
      opacity: [0, 1],
      y: [6, 0],
      duration: 420,
      ease: "out(4)",
    });
  }, []);

  const copy = (): void => {
    void navigator.clipboard.writeText(turn.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const error = failed ? describeError(turn.content) : null;

  return (
    <article
      ref={ref}
      className={s.turn}
      data-role={turn.role}
      data-status={turn.status ?? "done"}
      aria-label={isUser ? "You" : agentName}
    >
      <div className={s.gutter} aria-hidden="true">
        {isUser ? (
          <span className={s.youMark} />
        ) : (
          <span className={s.agentMark} style={idStyle(color)}>
            {mark}
          </span>
        )}
      </div>

      <div className={s.turnMain}>
        <div className={s.turnHead}>
          <span className={s.speaker}>{isUser ? "You" : agentName}</span>
          <time className={s.turnTime} dateTime={new Date(turn.at).toISOString()}>
            {clock(turn.at)}
          </time>
          {turn.tokensOut !== undefined && turn.tokensOut > 0 ? (
            <span className={s.turnTime}>{count(turn.tokensOut)} tokens</span>
          ) : null}
          <div className={s.turnActions}>
            {canCopy ? (
              <button
                type="button"
                className={s.iconButton}
                onClick={copy}
                aria-label={copied ? "Copied" : "Copy message"}
                title={copied ? "Copied" : "Copy"}
              >
                {copied ? <CheckGlyph /> : <CopyGlyph />}
              </button>
            ) : null}
            {isUser && !failed ? (
              <button
                type="button"
                className={s.iconButton}
                onClick={() => onEdit(turn.id)}
                disabled={busy}
                aria-label="Edit message"
                title="Edit and resend"
              >
                <EditGlyph />
              </button>
            ) : null}
            {!isUser && !streaming && !failed ? (
              <button
                type="button"
                className={s.iconButton}
                onClick={() => onRegenerate(turn.id)}
                disabled={busy}
                aria-label="Regenerate response"
                title="Write this reply again"
              >
                <RegenGlyph />
              </button>
            ) : null}
          </div>
        </div>

        {tools.length > 0 ? <ToolReadouts tools={tools} /> : null}

        {error !== null ? (
          <div className={s.error} role="alert">
            <span className={s.errorMark} aria-hidden="true" />
            <div className={s.errorText}>
              <p className={s.errorTitle}>{error.title}</p>
              <p className={s.errorAdvice}>{error.advice}</p>
              <details className={s.errorDetail}>
                <summary>
                  <Chevron />
                  What the server said
                </summary>
                <pre>{turn.content}</pre>
              </details>
              <div>
                <Button
                  size="sm"
                  onClick={() => onRegenerate(turn.id)}
                  disabled={busy}
                >
                  <RegenGlyph />
                  Try again
                </Button>
              </div>
            </div>
          </div>
        ) : isUser ? (
          <p className={s.userBody}>{turn.content}</p>
        ) : turn.content.length > 0 ? (
          <div className={s.agentBody}>
            <MarkdownContent content={turn.content} />
          </div>
        ) : null}

        {stopped ? (
          <p className={s.stoppedNote}>
            <span className={s.stoppedMark} aria-hidden="true" />
            You stopped this reply{turn.content.length > 0 ? " before it finished" : ""}.
            Send again when you&rsquo;re ready.
          </p>
        ) : null}

        {live !== null ? (
          <div className={s.live} role="status">
            <span className={s.liveMark} aria-hidden="true" />
            <span className={s.liveText}>
              {turn.activity ??
                (turn.content.length > 0 ? "Writing the reply" : "Thinking")}
              <span className={s.caret} aria-hidden="true" />
            </span>
            <span className={s.liveFigure}>
              step {live.step} · {duration(live.elapsedMs)}
            </span>
          </div>
        ) : null}
      </div>
    </article>
  );
}

/** Each tool call as a compact instrument readout; its result folds away. */
function ToolReadouts({ tools }: { tools: ToolCallRecord[] }): React.ReactElement {
  return (
    <ol className={s.tools} aria-label="Tool calls">
      {tools.map((t) => {
        const word =
          t.state === "ok"
            ? "ok"
            : t.state === "failed"
              ? "failed"
              : t.state === "running"
                ? "running"
                : "queued";
        return (
          <li key={t.key}>
            <details className={s.tool} data-state={t.state}>
              <summary className={s.toolSummary}>
                <span className={s.toolMark} aria-hidden="true" />
                <span className={s.toolName} title={TOOL_LABELS[t.name] ?? t.name}>
                  {t.name}
                </span>
                <span className={s.toolArgs}>{argsSummary(t.args)}</span>
                <span className={s.toolFigure}>
                  <span className={s.toolWord}>{word}</span>
                  {t.ms !== null ? ` ${duration(t.ms)}` : ""}
                </span>
                <Chevron />
              </summary>
              <div className={s.toolBody}>
                <span className={s.toolLabel}>Asked with</span>
                <pre>{prettyArgs(t.args)}</pre>
                <span className={s.toolLabel}>Got back</span>
                <pre>
                  {t.result === null
                    ? t.state === "running" || t.state === "requested"
                      ? "Waiting for the result."
                      : "(nothing)"
                    : t.result || "(empty result)"}
                </pre>
              </div>
            </details>
          </li>
        );
      })}
    </ol>
  );
}

/* ----------------------------------------------------------- glyphs --- */

function Glyph({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function CopyGlyph(): React.ReactElement {
  return (
    <Glyph>
      <rect x="4.5" y="4.5" width="7" height="7" rx="1" />
      <path d="M9.5 4.5V3a.5.5 0 0 0-.5-.5H3a.5.5 0 0 0-.5.5v6a.5.5 0 0 0 .5.5h1.5" />
    </Glyph>
  );
}

function CheckGlyph(): React.ReactElement {
  return (
    <Glyph>
      <path d="M2.5 7.5l3 3 6-7" />
    </Glyph>
  );
}

function EditGlyph(): React.ReactElement {
  return (
    <Glyph>
      <path d="M9.5 2.5l2 2-6.5 6.5H3v-2z" />
      <path d="M8 4l2 2" />
    </Glyph>
  );
}

function RegenGlyph(): React.ReactElement {
  return (
    <Glyph>
      <path d="M11.5 7a4.5 4.5 0 1 1-1.3-3.2" />
      <path d="M11 1.8v2.4H8.6" />
    </Glyph>
  );
}

function ExportGlyph(): React.ReactElement {
  return (
    <Glyph>
      <path d="M7 2v7M4 6.5 7 9.5l3-3" />
      <path d="M2.5 10.5v1h9v-1" />
    </Glyph>
  );
}

function SendGlyph(): React.ReactElement {
  return (
    <Glyph>
      <path d="M2.5 7h9M8 3.5 11.5 7 8 10.5" />
    </Glyph>
  );
}

function ArrowGlyph(): React.ReactElement {
  return (
    <Glyph>
      <path d="M3 7h8M8 4l3 3-3 3" />
    </Glyph>
  );
}

function StopGlyph(): React.ReactElement {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <rect x="1" y="1" width="8" height="8" rx="1" fill="currentColor" />
    </svg>
  );
}

function GaugeGlyph(): React.ReactElement {
  return (
    <Glyph>
      <path d="M2 10a5 5 0 0 1 10 0" />
      <path d="M7 10l2.2-3" />
    </Glyph>
  );
}

function Chevron(): React.ReactElement {
  return (
    <svg
      className={s.chevron}
      width="10"
      height="10"
      viewBox="0 0 10 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      aria-hidden="true"
    >
      <path d="M3.5 2 6.5 5l-3 3" />
    </svg>
  );
}
