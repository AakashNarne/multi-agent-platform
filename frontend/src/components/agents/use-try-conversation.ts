"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useCancelRun, useRunEventStream, useTryTemplate } from "@/lib/api/hooks";
import type { AgentTemplate, ChatTurn } from "@/lib/api/types";

export interface TryTurn {
  id: number;
  role: "user" | "assistant";
  content: string;
  status?: "pending" | "error";
  /** Tool currently in use, while the reply is pending. */
  using?: string | null;
  /** Tools the reply used, in order. */
  used?: string[];
}

function str(p: Record<string, unknown>, k: string): string | null {
  const v = p[k];
  return typeof v === "string" ? v : null;
}

/**
 * A practice conversation with a template, streamed over the run socket.
 * A fresh conversation per template comes from the caller remounting this
 * hook's component (a `key`), not from a reset effect.
 */
export function useTryConversation(template: AgentTemplate | null) {
  const [turns, setTurns] = React.useState<TryTurn[]>([]);
  const [input, setInput] = React.useState("");
  const [runId, setRunId] = React.useState<string | null>(null);
  const idRef = React.useRef(0);
  const pendingRef = React.useRef<number | null>(null);
  const seenRef = React.useRef(0);
  const endRef = React.useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const tryTemplate = useTryTemplate();
  const cancel = useCancelRun();
  const stream = useRunEventStream(runId);

  const nextId = (): number => {
    idRef.current += 1;
    return idRef.current;
  };

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [turns]);

  const patchPending = React.useCallback((fn: (t: TryTurn) => TryTurn): void => {
    const id = pendingRef.current;
    if (id === null) return;
    setTurns((prev) => prev.map((t) => (t.id === id ? fn(t) : t)));
  }, []);

  // Fold streamed events into the pending reply.
  React.useEffect(() => {
    if (runId === null) {
      seenRef.current = 0;
      return;
    }
    const fresh = stream.events.slice(seenRef.current);
    if (fresh.length === 0) return;
    seenRef.current = stream.events.length;
    let finished = false;
    for (const ev of fresh) {
      const p = (ev.payload ?? {}) as Record<string, unknown>;
      if (ev.type === "message.delta") {
        const d = str(p, "delta") ?? "";
        if (d !== "") patchPending((t) => ({ ...t, content: t.content + d, using: null }));
      } else if (ev.type === "message.created") {
        const calls = p["tool_calls"];
        if (Array.isArray(calls) && calls.length > 0) patchPending((t) => ({ ...t, content: "" }));
      } else if (ev.type === "tool.called") {
        const tool = str(p, "tool") ?? "tool";
        patchPending((t) => ({ ...t, using: tool, used: [...(t.used ?? []), tool] }));
      } else if (ev.type === "tool.completed") {
        patchPending((t) => ({ ...t, using: null }));
      } else if (ev.type === "run.completed") {
        const output = str(p, "output") ?? "";
        // The engine reports model failures as a bracketed line in the output.
        if (/^\[[\w -]*error\]/i.test(output.trim())) {
          patchPending((t) => ({
            ...t,
            status: "error",
            using: null,
            content: `The model didn’t answer (${output.trim()}). Check the model settings and your internet connection, then send again.`,
          }));
          finished = true;
          continue;
        }
        patchPending((t) => ({
          ...t,
          status: undefined,
          using: null,
          content: output !== "" ? output : t.content !== "" ? t.content : "It finished without saying anything.",
        }));
        finished = true;
      } else if (ev.type === "run.failed") {
        const err = str(p, "error") ?? "The run failed without a message.";
        patchPending((t) => ({ ...t, status: "error", using: null, content: err }));
        finished = true;
      } else if (ev.type === "run.cancelled") {
        patchPending((t) => ({ ...t, status: "error", using: null, content: t.content || "You stopped it." }));
        finished = true;
      }
    }
    if (finished) {
      pendingRef.current = null;
      setRunId(null);
      void qc.invalidateQueries({ queryKey: ["runs"] });
    }
  }, [stream.events, runId, qc, patchPending]);

  // A socket that cannot recover leaves the reply pending forever otherwise.
  React.useEffect(() => {
    if (runId === null || stream.error === null) return;
    patchPending((t) => ({
      ...t,
      status: "error",
      using: null,
      content: `Lost touch with the run (${stream.error}). Check Activity for its result, or send again.`,
    }));
    pendingRef.current = null;
    setRunId(null);
  }, [stream.error, runId, patchPending]);

  const busy = tryTemplate.isPending || runId !== null;

  const send = (): void => {
    if (template === null) return;
    const text = input.trim();
    if (text === "" || busy) return;
    const history: ChatTurn[] = turns
      .filter((t) => t.status === undefined && t.content !== "")
      .map((t) => ({ role: t.role, content: t.content }));
    const replyId = nextId();
    const userId = nextId();
    pendingRef.current = replyId;
    seenRef.current = 0;
    setTurns((prev) => [
      ...prev,
      { id: userId, role: "user", content: text },
      { id: replyId, role: "assistant", content: "", status: "pending", using: null, used: [] },
    ]);
    setInput("");
    tryTemplate.mutate(
      { id: template.id, input: text, history },
      {
        onSuccess: (data) => setRunId(data.run_id),
        onError: (err) => {
          patchPending((t) => ({
            ...t,
            status: "error",
            content: `It couldn’t start: ${err.message}. Check that the local engine is running, then send again.`,
          }));
          pendingRef.current = null;
        },
      },
    );
  };

  const stop = (): void => {
    if (runId !== null) cancel.mutate(runId);
  };

  return {
    turns,
    input,
    setInput,
    runId,
    busy,
    stopping: cancel.isPending,
    send,
    stop,
    endRef,
  };
}
