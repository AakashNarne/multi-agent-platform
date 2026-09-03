"use client";

import * as React from "react";
import {
  ArrowUp,
  Check,
  Copy,
  Download,
  History,
  Pencil,
  RotateCw,
  Square,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Magnetic } from "@/components/motion/magnetic";
import { TOOL_LABELS } from "@/components/agents/agent-form";
import { MarkdownContent } from "@/components/agents/markdown-content";
import { RunDrawer } from "@/components/runs/run-drawer";
import { cn } from "@/lib/utils";
import {
  useCancelRun,
  useRunAgent,
  useRunEventStream,
  useRunsByAgent,
  useTryTemplate,
} from "@/lib/api/hooks";
import type { AgentRead, AgentTemplate, ChatTurn, RunRead } from "@/lib/api/types";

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
  status?: "pending" | "error";
  tokensOut?: number;
  /** What the agent is doing right now while content is still empty, e.g.
   * "Using web search…" — cleared once real reply text starts streaming. */
  activity?: string | null;
}

export function RunConsole({
  subject,
  onClose,
}: RunConsoleProps): React.ReactElement {
  const open = subject !== null;
  const name = subject?.kind === "agent" ? subject.agent.name : subject?.template.name;
  const role = subject?.kind === "agent" ? subject.agent.role : subject?.template.role;

  const [turns, setTurns] = React.useState<Turn[]>([]);
  const [input, setInput] = React.useState("");
  const [activeRunId, setActiveRunId] = React.useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [selectedRun, setSelectedRun] = React.useState<RunRead | null>(null);
  const idRef = React.useRef(0);
  const pendingIdRef = React.useRef<number | null>(null);
  const processedRef = React.useRef(0);
  const taRef = React.useRef<HTMLTextAreaElement>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const run = useRunAgent();
  const tryTemplate = useTryTemplate();
  const cancelRun = useCancelRun();
  const stream = useRunEventStream(activeRunId);
  const agentId = subject?.kind === "agent" ? subject.agent.id : null;
  const runHistory = useRunsByAgent(historyOpen ? agentId : null);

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
      pendingIdRef.current = null;
      processedRef.current = 0;
      setActiveRunId(null);
      setHistoryOpen(false);
      setSelectedRun(null);
    }
  }, [subject]);

  // Keep the latest message in view.
  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  // Apply live run events (streamed reply tokens, completion, failure) onto
  // the pending assistant turn as they arrive over the WebSocket.
  React.useEffect(() => {
    if (activeRunId === null) {
      processedRef.current = 0;
      return;
    }
    const newEvents = stream.events.slice(processedRef.current);
    if (newEvents.length === 0) return;
    processedRef.current = stream.events.length;
    const pendingId = pendingIdRef.current;
    if (pendingId === null) return;

    for (const ev of newEvents) {
      const payload = (ev.payload ?? {}) as Record<string, unknown>;
      if (ev.type === "message.delta") {
        const delta = typeof payload.delta === "string" ? payload.delta : "";
        if (!delta) continue;
        setTurns((prev) =>
          prev.map((t) =>
            t.id === pendingId ? { ...t, content: t.content + delta, activity: null } : t,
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
        const toolName = typeof payload.tool === "string" ? payload.tool : "a tool";
        const label = TOOL_LABELS[toolName] ?? toolName;
        setTurns((prev) =>
          prev.map((t) => (t.id === pendingId ? { ...t, activity: `Using ${label}…` } : t)),
        );
      } else if (ev.type === "tool.completed") {
        setTurns((prev) =>
          prev.map((t) => (t.id === pendingId ? { ...t, activity: null } : t)),
        );
      } else if (ev.type === "run.completed") {
        const output = typeof payload.output === "string" ? payload.output : "";
        const tokensOut = typeof payload.tokens_out === "number" ? payload.tokens_out : undefined;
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
        setActiveRunId(null);
      } else if (ev.type === "run.failed") {
        const err = typeof payload.error === "string" ? payload.error : "run failed";
        setTurns((prev) =>
          prev.map((t) =>
            t.id === pendingId ? { ...t, status: "error", content: err, activity: null } : t,
          ),
        );
        setActiveRunId(null);
      } else if (ev.type === "run.cancelled") {
        setTurns((prev) =>
          prev.map((t) =>
            t.id === pendingId
              ? { ...t, status: "error", content: t.content || "Stopped.", activity: null }
              : t,
          ),
        );
        setActiveRunId(null);
      }
    }
  }, [stream.events, activeRunId]);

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

  const launchRun = (userText: string, history: ChatTurn[], assistantId: number): void => {
    if (subject === null) return;
    const mutate = subject.kind === "agent" ? run.mutate : tryTemplate.mutate;
    const targetId = subject.kind === "agent" ? subject.agent.id : subject.template.id;
    mutate(
      { id: targetId, input: userText, history },
      {
        onSuccess: (data) => setActiveRunId(data.run_id),
        onError: (err) => {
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
    const history: ChatTurn[] = turns
      .filter((t) => t.status === undefined && t.content)
      .map((t) => ({ role: t.role, content: t.content }));

    const assistantId = nextId();
    pendingIdRef.current = assistantId;
    processedRef.current = 0;
    setTurns((prev) => [
      ...prev,
      { id: nextId(), role: "user", content: text },
      { id: assistantId, role: "assistant", content: "", status: "pending" },
    ]);
    setInput("");
    requestAnimationFrame(autosize);

    // Kick off the run — it executes in the background and streams its
    // reply back over the WebSocket the effect above listens to.
    launchRun(text, history, assistantId);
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

    const history: ChatTurn[] = turns
      .slice(0, userIdx)
      .filter((t) => t.status === undefined && t.content)
      .map((t) => ({ role: t.role, content: t.content }));

    const newAssistantId = nextId();
    pendingIdRef.current = newAssistantId;
    processedRef.current = 0;
    setTurns((prev) => [
      ...prev.slice(0, idx),
      { id: newAssistantId, role: "assistant", content: "", status: "pending" },
    ]);

    launchRun(userText, history, newAssistantId);
  };

  const exportConversation = (): void => {
    const lines = turns
      .filter((t) => t.content && t.status !== "error")
      .map((t) => `**${t.role === "user" ? "You" : name ?? "Agent"}:**\n\n${t.content}`);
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

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
        <DialogContent className="flex h-[80dvh] max-w-2xl flex-col">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2">
              <DialogTitle className="flex items-baseline gap-2">
                {name ?? "agent"}
                <span className="font-mono text-[11px] font-normal text-muted">
                  {role}
                </span>
                {subject?.kind === "template" ? (
                  <span className="font-mono text-[10px] font-normal uppercase tracking-wider text-accent">
                    preview
                  </span>
                ) : null}
              </DialogTitle>
              <div className="mr-6 flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={exportConversation}
                  disabled={turns.length === 0}
                  aria-label="Export conversation"
                  title="Export conversation"
                  className="rounded p-1.5 text-muted hover:bg-elevated hover:text-foreground disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  <Download className="size-3.5" strokeWidth={1.75} />
                </button>
                {subject?.kind === "agent" ? (
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(true)}
                    aria-label="Run history"
                    title="Run history"
                    className="rounded p-1.5 text-muted hover:bg-elevated hover:text-foreground"
                  >
                    <History className="size-3.5" strokeWidth={1.75} />
                  </button>
                ) : null}
              </div>
            </div>
          </DialogHeader>

          {/* Thread */}
          <div className="flex-1 space-y-4 overflow-y-auto pr-1">
            {turns.length === 0 ? (
              <div className="flex h-full min-h-32 flex-col items-center justify-center text-center text-sm text-muted">
                <p>Send a message to {name ?? "this agent"}.</p>
                <p className="mt-1 text-xs">
                  It remembers the conversation. Shift+Enter for a new line.
                </p>
              </div>
            ) : (
              turns.map((t) => (
                <Bubble key={t.id} turn={t} onEdit={editUserTurn} onRegenerate={regenerate} />
              ))
            )}
            <div ref={bottomRef} />
          </div>

          {/* Composer */}
          <div className="flex items-end gap-2 rounded-lg border border-faint bg-canvas p-2 focus-within:border-accent/50">
            <textarea
              ref={taRef}
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                autosize();
              }}
              onKeyDown={onKeyDown}
              placeholder="Message the agent…"
              className="max-h-40 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm leading-relaxed outline-none placeholder:text-muted/70"
            />
            {activeRunId !== null ? (
              <Magnetic strength={0.3}>
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() =>
                    cancelRun.mutate(activeRunId, {
                      // A cancel can legitimately fail (409 run_not_cancellable
                      // for a run owned by a previous backend process). Say so
                      // on the pending turn instead of silently doing nothing.
                      onError: (err) =>
                        setTurns((prev) =>
                          prev.map((t) =>
                            t.status === "pending"
                              ? { ...t, status: "error", content: err.message, activity: null }
                              : t,
                          ),
                        ),
                    })
                  }
                  disabled={cancelRun.isPending}
                  aria-label="Stop generating"
                  title="Stop"
                >
                  <Square strokeWidth={2} className="size-3.5" />
                </Button>
              </Magnetic>
            ) : (
              <Magnetic strength={0.3}>
                <Button
                  size="icon"
                  onClick={send}
                  disabled={busy || input.trim().length === 0}
                  aria-label="Send message"
                >
                  <ArrowUp strokeWidth={2.25} />
                </Button>
              </Magnetic>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Per-agent run history — separate dialog so it can stack over the
          chat without losing in-progress composer state. */}
      <Dialog open={historyOpen} onOpenChange={(next) => (next ? null : setHistoryOpen(false))}>
        <DialogContent className="max-h-[70vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Run history</DialogTitle>
          </DialogHeader>
          {runHistory.isPending ? (
            <div className="text-xs text-muted">loading…</div>
          ) : runHistory.data && runHistory.data.length > 0 ? (
            <div className="divide-y divide-faint border border-faint">
              {runHistory.data.map((r) => {
                const preview = typeof r.input.text === "string" ? r.input.text : "";
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRun(r)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs hover:bg-elevated"
                  >
                    <span className="min-w-0 flex-1 truncate">{preview || "(empty)"}</span>
                    <span className="shrink-0 text-muted">
                      {r.status} · {new Date(r.created_at).toLocaleString()}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-xs text-muted">no runs yet</div>
          )}
        </DialogContent>
      </Dialog>
      <RunDrawer run={selectedRun} onClose={() => setSelectedRun(null)} />
    </>
  );
}

function Bubble({
  turn,
  onEdit,
  onRegenerate,
}: {
  turn: Turn;
  onEdit: (id: number) => void;
  onRegenerate: (id: number) => void;
}): React.ReactElement {
  const isUser = turn.role === "user";
  const [copied, setCopied] = React.useState(false);
  const canAct = turn.status !== "error" && turn.content.length > 0;

  const copy = (): void => {
    void navigator.clipboard.writeText(turn.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div className={cn("group flex flex-col gap-1", isUser ? "items-end" : "items-start")}>
      <span className="px-1 font-mono text-[10px] uppercase tracking-wider text-muted">
        {isUser ? "you" : "agent"}
      </span>
      <div
        className={cn(
          "max-w-[85%] rounded-lg border px-3.5 py-2.5 text-sm leading-relaxed",
          isUser
            ? "border-accent/30 bg-accent/10 text-foreground"
            : "border-faint bg-elevated text-foreground",
          turn.status === "error" && "border-destructive/40 bg-destructive/10 text-destructive",
        )}
      >
        {turn.status === "pending" && turn.content.length === 0 ? (
          turn.activity ? (
            <ToolActivity label={turn.activity} />
          ) : (
            <ThinkingDots />
          )
        ) : turn.status === "error" || isUser ? (
          <span className="whitespace-pre-wrap break-words">{turn.content}</span>
        ) : (
          <MarkdownContent content={turn.content} />
        )}
      </div>
      <div className="flex items-center gap-2">
        {turn.tokensOut !== undefined && turn.tokensOut > 0 ? (
          <span className="px-1 font-mono text-[10px] text-muted/70">
            {turn.tokensOut} tok
          </span>
        ) : null}
        {canAct ? (
          <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
            <button
              type="button"
              onClick={copy}
              aria-label="Copy message"
              title="Copy"
              className="rounded p-1 text-muted hover:bg-elevated hover:text-foreground"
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
                aria-label="Edit message"
                title="Edit"
                className="rounded p-1 text-muted hover:bg-elevated hover:text-foreground"
              >
                <Pencil className="size-3" strokeWidth={1.75} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onRegenerate(turn.id)}
                aria-label="Regenerate response"
                title="Regenerate"
                className="rounded p-1 text-muted hover:bg-elevated hover:text-foreground"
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

function ThinkingDots(): React.ReactElement {
  return (
    <span className="flex items-center gap-1 py-1" aria-label="thinking">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1.5 animate-bounce rounded-full bg-muted"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </span>
  );
}

function ToolActivity({ label }: { label: string }): React.ReactElement {
  return (
    <span className="flex items-center gap-1.5 py-1 text-xs text-muted" aria-label={label}>
      <span className="flex items-center gap-1">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="size-1 animate-bounce rounded-full bg-muted"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </span>
      {label}
    </span>
  );
}
