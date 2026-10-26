"use client";

/**
 * Try a prebuilt agent before installing it. A stone sheet beside the
 * catalogue: a short practice conversation (streamed over the run socket),
 * with the tools it reaches for shown as they happen, and Install one click
 * away once you like how it answers. Nothing is saved to your agents.
 */

import * as React from "react";
import Link from "next/link";

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/agents/markdown-content";
import { ToolAssembly, ToolGlyph } from "@/components/agents/tool-glyph";
import { MODEL_WORDS, PLAN_WORDS, abilitySentence, toolWords } from "@/components/agents/library-copy";
import { Spinner, Tick, type TemplateInstaller } from "@/components/agents/prebuilt-gallery";
import type { AgentTemplate } from "@/lib/api/types";

import styles from "./library-try-sheet.module.css";
import { useTryConversation, type TryTurn } from "./use-try-conversation";

/** Pairs each tool with "name#n" (its nth use) — stable as the list grows. */
function occurrenceKeys(tools: readonly string[]): Array<[string, string]> {
  const seen = new Map<string, number>();
  return tools.map((tool) => {
    const n = (seen.get(tool) ?? 0) + 1;
    seen.set(tool, n);
    return [tool, `${tool}#${n}`];
  });
}

interface LibraryTrySheetProps {
  template: AgentTemplate | null;
  installer: TemplateInstaller;
  onClose: () => void;
}

export function LibraryTrySheet({
  template,
  installer,
  onClose,
}: LibraryTrySheetProps): React.ReactElement {
  // Remembered during render (React's "previous props" pattern), not via an
  // effect: `last` keeps the last template while the sheet animates closed,
  // so an opening sheet never paints a frame with a stale template, and `n`
  // moves whenever a template is opened, which keys a fresh conversation.
  const [memo, setMemo] = React.useState<{
    prev: AgentTemplate | null;
    last: AgentTemplate | null;
    n: number;
  }>({ prev: template, last: template, n: 0 });
  if (template !== memo.prev) {
    setMemo({
      prev: template,
      last: template ?? memo.last,
      n: template !== null ? memo.n + 1 : memo.n,
    });
  }
  const shown = template ?? memo.last;

  return (
    <TrySheetSession
      key={memo.n}
      open={template !== null}
      template={shown}
      installer={installer}
      onClose={onClose}
    />
  );
}

function TrySheetSession({
  open,
  template: t,
  installer,
  onClose,
}: {
  open: boolean;
  template: AgentTemplate | null;
  installer: TemplateInstaller;
  onClose: () => void;
}): React.ReactElement {
  const chat = useTryConversation(t);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      chat.send();
    }
  };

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
              {chat.turns.length === 0 ? (
                <p className={styles.empty}>
                  Ask it something you would want it to do for you. Its answer appears here.
                </p>
              ) : (
                <ol className={styles.turns}>
                  {chat.turns.map((turn) => (
                    <TryTurnRow key={turn.id} turn={turn} agentName={t.name} />
                  ))}
                </ol>
              )}
              <div ref={chat.endRef} />
            </div>

            <form
              className={styles.composer}
              onSubmit={(e) => {
                e.preventDefault();
                chat.send();
              }}
            >
              <label htmlFor="try-input" className="sr-only">
                Message {t.name}
              </label>
              <textarea
                id="try-input"
                rows={2}
                value={chat.input}
                onChange={(e) => chat.setInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={`Ask ${t.name} something`}
                className={styles.input}
              />
              <div className={styles.composerRow}>
                <span className={styles.hint}>Enter to send, Shift+Enter for a new line</span>
                {chat.runId !== null ? (
                  <Button type="button" size="sm" onClick={chat.stop} disabled={chat.stopping}>
                    Stop
                  </Button>
                ) : null}
                <Button type="submit" size="sm" disabled={chat.busy || chat.input.trim() === ""}>
                  {chat.busy ? "Answering" : "Send"}
                </Button>
              </div>
            </form>

            <InstallRow template={t} installer={installer} />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function TryTurnRow({ turn, agentName }: { turn: TryTurn; agentName: string }): React.ReactElement {
  return (
    <li className={styles.turn} data-role={turn.role} data-status={turn.status}>
      <span className={styles.who}>{turn.role === "user" ? "You" : agentName}</span>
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
  );
}

/** Install, once you like it — or where the installed copy lives. */
function InstallRow({
  template: t,
  installer,
}: {
  template: AgentTemplate;
  installer: TemplateInstaller;
}): React.ReactElement {
  const agentId = installer.installed.get(t.id) ?? null;
  const installing = installer.pendingId === t.id;
  const installError = installer.failure?.id === t.id ? installer.failure.message : null;

  return (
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
  );
}
