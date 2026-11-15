"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";

import { type Status } from "@/components/runs/run-status";
import {
  useCancelRun,
  useRunAgent,
  useRunEventStream,
  useTryTemplate,
} from "@/lib/api/hooks";
import type { ChatTurn } from "@/lib/api/types";

import { addTelemetry, foldTapeAndTelemetry, turnUpdateFor } from "./run-events";
import {
  NO_TELEMETRY,
  type ConsoleSubject,
  type TapeEntry,
  type Telemetry,
  type Turn,
} from "./types";

/**
 * One conversation with one subject: the turns, the composer text, the
 * active run and its locally accumulated telemetry.
 *
 * TELEMETRY IS LOCAL, NOT DERIVED FROM THE LIVE STREAM. `useRunEventStream`
 * empties its event log the moment its run id goes null, which is exactly when
 * a run finishes — reading the counters straight off it would blank the rail
 * at the instant the operator wants to read it. So the events are accumulated
 * into local state as they arrive and cleared only when the next run starts.
 *
 * A fresh conversation per subject comes from the caller remounting this
 * hook's component (a `key`), not from a reset effect.
 */
export interface RunSession {
  turns: Turn[];
  input: string;
  onInputChange: (text: string) => void;
  activeRunId: string | null;
  tape: TapeEntry[];
  telemetry: Telemetry;
  streamConnected: boolean;
  streamError: string | null;
  busy: boolean;
  stopping: boolean;
  status: Status;
  elapsedMs: number | null;
  step: number;
  hasExportable: boolean;
  taRef: React.RefObject<HTMLTextAreaElement | null>;
  bottomRef: React.RefObject<HTMLDivElement | null>;
  send: () => void;
  stop: () => void;
  regenerate: (assistantId: number) => void;
  editUserTurn: (id: number) => void;
  pick: (text: string) => void;
  exportConversation: () => void;
}

/** History = every completed (non-pending, non-error) turn so far. */
function historyOf(turns: readonly Turn[]): ChatTurn[] {
  return turns
    .filter((t) => t.status === undefined && t.content)
    .map((t) => ({ role: t.role, content: t.content }));
}

function pendingTurn(id: number, at: number): Turn {
  return { id, role: "assistant", content: "", at, status: "pending" };
}

export function useRunSession(
  subject: ConsoleSubject | null,
  name: string | undefined,
): RunSession {
  const [turns, setTurns] = React.useState<Turn[]>([]);
  const [input, setInput] = React.useState("");
  const [activeRunId, setActiveRunId] = React.useState<string | null>(null);
  const [tape, setTape] = React.useState<TapeEntry[]>([]);
  const [telemetry, setTelemetry] = React.useState<Telemetry>(NO_TELEMETRY);
  const [runStart, setRunStart] = React.useState<number | null>(null);
  const [runEnd, setRunEnd] = React.useState<number | null>(null);
  const [now, setNow] = React.useState(() => Date.now());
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

  const nextId = (): number => {
    idRef.current += 1;
    return idRef.current;
  };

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

    const { entries, delta } = foldTapeAndTelemetry(newEvents, () => {
      tapeIdRef.current += 1;
      return tapeIdRef.current;
    });
    if (entries.length > 0) setTape((prev) => [...prev, ...entries]);
    setTelemetry((prev) => addTelemetry(prev, delta));

    const pendingId = pendingIdRef.current;
    if (pendingId === null) return;

    const nextToolKey = (): number => {
      toolKeyRef.current += 1;
      return toolKeyRef.current;
    };

    // The run row this console just produced is now in a terminal state, so
    // every surface built on the runs endpoint is stale until this fires.
    let finished = false;

    for (const ev of newEvents) {
      const { patch, terminal } = turnUpdateFor(ev, nextToolKey);
      if (patch !== null) {
        setTurns((prev) => prev.map((t) => (t.id === pendingId ? patch(t) : t)));
      }
      if (terminal) {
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

  const focusComposer = (): void => {
    requestAnimationFrame(() => {
      autosize();
      taRef.current?.focus();
    });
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
    focusComposer();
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

    const priorTurns = historyOf(turns);
    const assistantId = nextId();
    const userId = nextId();
    armRun(assistantId);
    const at = Date.now();
    setTurns((prev) => [
      ...prev,
      { id: userId, role: "user", content: text, at },
      pendingTurn(assistantId, at),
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

    const priorTurns = historyOf(turns.slice(0, userIdx));
    const newAssistantId = nextId();
    armRun(newAssistantId);
    setTurns((prev) => [...prev.slice(0, idx), pendingTurn(newAssistantId, Date.now())]);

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
    focusComposer();
  };

  const onInputChange = (text: string): void => {
    setInput(text);
    autosize();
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

  return {
    turns,
    input,
    onInputChange,
    activeRunId,
    tape,
    telemetry,
    streamConnected: stream.connected,
    streamError: stream.error,
    busy,
    stopping: cancelRun.isPending,
    status,
    elapsedMs: runStart === null ? null : (runEnd ?? now) - runStart,
    step: telemetry.llmCalls + 1,
    hasExportable: turns.some((t) => t.content && t.status !== "error"),
    taRef,
    bottomRef,
    send,
    stop,
    regenerate,
    editUserTurn,
    pick,
    exportConversation,
  };
}
