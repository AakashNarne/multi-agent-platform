"use client";

/**
 * Try a prebuilt agent before installing it. A stone sheet beside the
 * catalogue: a short practice conversation (streamed over the run socket),
 * with the tools it reaches for shown as they happen, and Install one click
 * away once you like how it answers. Nothing is saved to your agents.
 */

import * as React from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/agents/markdown-content";
import { ToolAssembly, ToolGlyph } from "@/components/agents/tool-glyph";
import { MODEL_WORDS, PLAN_WORDS, abilitySentence, toolWords } from "@/components/agents/library-copy";
import { Spinner, Tick, type TemplateInstaller } from "@/components/agents/prebuilt-gallery";
import { useCancelRun, useRunEventStream, useTryTemplate } from "@/lib/api/hooks";
import type { AgentTemplate, ChatTurn } from "@/lib/api/types";

import styles from "./library-try-sheet.module.css";

interface Turn {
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

/** Pairs each tool with "name#n" (its nth use) — stable as the list grows. */
function occurrenceKeys(tools: readonly string[]): Array<[string, string]> {
  const seen = new Map<string, number>();
  return tools.map((tool) => {
    const n = (seen.get(tool) ?? 0) + 1;
    seen.set(tool, n);
    return [tool, `${tool}#${n}`];
  });
}

export function LibraryTrySheet({
  template,
  installer,
  onClose,
}: {
  template: AgentTemplate | null;
  installer: TemplateInstaller;
  onClose: () => void;
}): React.ReactElement {
  const open = template !== null;
  // Keep the last template while the sheet animates closed.
  // Remembered during render (React's "previous props" pattern), not via an
  // effect, so an opening sheet never paints a frame with a stale template.
  const [lastShown, setLastShown] = React.useState<AgentTemplate | null>(template);
  if (template !== null && template !== lastShown) setLastShown(template);
  const shown = template ?? lastShown;

  const [turns, setTurns] = React.useState<Turn[]>([]);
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

  // A fresh conversation for each template opened.
  React.useEffect(() => {
    if (template === null) return;
    setTurns([]);
    setInput("");
    setRunId(null);
    pendingRef.current = null;
    seenRef.current = 0;
  }, [template]);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [turns]);

  const patchPending = React.useCallback((fn: (t: Turn) => Turn): void => {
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
    if (shown === null) return;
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
      { id: shown.id, input: text, history },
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

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  const t = shown;
  const agentId = t === null ? null : (installer.installed.get(t.id) ?? null);
  const installing = t !== null && installer.pendingId === t.id;
  const installError = t !== null && installer.failure?.id === t.id ? installer.failure.message : null;

  return (
    <Sheet open={open} onOpenChange={(o) => (o ? undefined : onClose())}>
      <SheetContent className={styles.sheet} aria-describedby="try-sheet-desc">
        {t === null ? (
          <SheetTitle>Try an agent</SheetTitle>
        ) : (
          <>
            <header className={styles.head}>
              <span className={styles.machine}>
                <ToolAssembly tools={t.tools} size={28} />
              </span>
              <SheetTitle className={styles.title}>Try {t.name}</SheetTitle>
              <SheetDescription id="try-sheet-desc" className={styles.desc}>
                {t.summary} A practice conversation: nothing is added to your agents.
              </SheetDescription>
              <p className={styles.meta}>
                {abilitySentence(t.tools)} {PLAN_WORDS[t.min_tier]}, {MODEL_WORDS[t.model_tier].toLowerCase()}.
              </p>
            </header>

            <div className={styles.transcript} aria-live="polite">
              {turns.length === 0 ? (
                <p className={styles.empty}>
                  Ask it something you would want it to do for you. Its answer appears here.
                </p>
              ) : (
                <ol className={styles.turns}>
                  {turns.map((turn) => (
                    <li key={turn.id} className={styles.turn} data-role={turn.role} data-status={turn.status}>
                      <span className={styles.who}>{turn.role === "user" ? "You" : t.name}</span>
                      <div className={styles.body}>
                        {turn.used !== undefined && turn.used.length > 0 ? (
                          <ul className={styles.used} aria-label="Tools it used">
                            {occurrenceKeys(turn.used).map(([tool, key]) => (
                              <li key={key}>
                                <ToolGlyph tool={tool} size={14} />
                                {toolWords(tool)}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {turn.status === "pending" && turn.content === "" ? (
                          <span className={styles.working}>
                            <Spinner />
                            {turn.using != null ? `${toolWords(turn.using)}…` : "Thinking…"}
                          </span>
                        ) : turn.status === "error" ? (
                          <p className={styles.failed} role="alert">
                            {turn.content}
                          </p>
                        ) : turn.role === "assistant" ? (
                          <div className={styles.reply}>
                            <MarkdownContent content={turn.content} />
                          </div>
                        ) : (
                          <p className={styles.said}>{turn.content}</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
              <div ref={endRef} />
            </div>

            <form
              className={styles.composer}
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <label htmlFor="try-input" className="sr-only">
                Message {t.name}
              </label>
              <textarea
                id="try-input"
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={`Ask ${t.name} something`}
                className={styles.input}
              />
              <div className={styles.composerRow}>
                <span className={styles.hint}>Enter to send, Shift+Enter for a new line</span>
                {runId !== null ? (
                  <Button type="button" size="sm" onClick={() => cancel.mutate(runId)} disabled={cancel.isPending}>
                    Stop
                  </Button>
                ) : null}
                <Button type="submit" size="sm" disabled={busy || input.trim() === ""}>
                  {busy ? "Answering" : "Send"}
                </Button>
              </div>
            </form>

            <footer className={styles.installRow}>
              {agentId !== null ? (
                <>
                  <span className={styles.installed}>
                    <Tick />
                    Installed. It runs on your computer now.
                  </span>
                  <Button asChild size="sm">
                    <Link href={`/agents?agent=${agentId}`}>Open in Your agents</Link>
                  </Button>
                </>
              ) : (
                <>
                  <span className={installError !== null ? styles.installError : styles.installNote} role={installError !== null ? "alert" : undefined}>
                    {installError !== null
                      ? `Couldn’t install: ${installError}. Check the local engine is running, then retry.`
                      : "Like how it works? Install it to keep it and run it on a schedule."}
                  </span>
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => installer.install(t)}
                    disabled={installing || installer.pendingId !== null}
                    aria-busy={installing}
                    aria-label={`Install ${t.name}`}
                  >
                    {installing ? (
                      <>
                        <Spinner />
                        Installing
                      </>
                    ) : installError !== null ? (
                      "Retry install"
                    ) : (
                      "Install"
                    )}
                  </Button>
                </>
              )}
            </footer>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
