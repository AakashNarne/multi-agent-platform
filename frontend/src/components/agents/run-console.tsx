"use client";

import * as React from "react";
import { ArrowUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Magnetic } from "@/components/motion/magnetic";
import { cn } from "@/lib/utils";
import { useRunAgent, useTryTemplate } from "@/lib/api/hooks";
import type { AgentRead, AgentTemplate, ChatTurn } from "@/lib/api/types";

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
  const idRef = React.useRef(0);
  const taRef = React.useRef<HTMLTextAreaElement>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const run = useRunAgent();
  const tryTemplate = useTryTemplate();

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
    }
  }, [subject]);

  // Keep the latest message in view.
  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  const autosize = (): void => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  const busy = run.isPending || tryTemplate.isPending;

  const send = (): void => {
    if (subject === null) return;
    const text = input.trim();
    if (!text || busy) return;

    // History = every completed (non-pending, non-error) turn so far.
    const history: ChatTurn[] = turns
      .filter((t) => t.status === undefined && t.content)
      .map((t) => ({ role: t.role, content: t.content }));

    const assistantId = nextId();
    setTurns((prev) => [
      ...prev,
      { id: nextId(), role: "user", content: text },
      { id: assistantId, role: "assistant", content: "", status: "pending" },
    ]);
    setInput("");
    requestAnimationFrame(autosize);

    const mutate = subject.kind === "agent" ? run.mutate : tryTemplate.mutate;
    const targetId = subject.kind === "agent" ? subject.agent.id : subject.template.id;
    mutate(
      { id: targetId, input: text, history },
      {
        onSuccess: (data) => {
          setTurns((prev) =>
            prev.map((t) =>
              t.id === assistantId
                ? data.status === "completed"
                  ? {
                      ...t,
                      status: undefined,
                      content: data.output || "(no output)",
                      tokensOut: data.tokens_out,
                    }
                  : {
                      ...t,
                      status: "error",
                      content: data.error || `run ${data.status}`,
                    }
                : t,
            ),
          );
        },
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

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="flex h-[80dvh] max-w-2xl flex-col">
        <DialogHeader>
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
            turns.map((t) => <Bubble key={t.id} turn={t} />)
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
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Bubble({ turn }: { turn: Turn }): React.ReactElement {
  const isUser = turn.role === "user";
  return (
    <div className={cn("flex flex-col gap-1", isUser ? "items-end" : "items-start")}>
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
        {turn.status === "pending" ? (
          <ThinkingDots />
        ) : (
          <span className="whitespace-pre-wrap break-words">{turn.content}</span>
        )}
      </div>
      {turn.tokensOut !== undefined && turn.tokensOut > 0 ? (
        <span className="px-1 font-mono text-[10px] text-muted/70">
          {turn.tokensOut} tok
        </span>
      ) : null}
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
