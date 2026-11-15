"use client";

import * as React from "react";
import { animate } from "animejs";

import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/agents/markdown-content";
import { useAnimeScope } from "@/lib/motion";

import { clock, count, describeError, duration, idStyle } from "./format";
import {
  CheckGlyph,
  Chevron,
  CopyGlyph,
  EditGlyph,
  RegenGlyph,
} from "./glyphs";
import { ToolReadouts } from "./tool-readouts";
import type { LiveFigures, Turn } from "./types";
import s from "./run-console.module.css";

interface TranscriptRowProps {
  turn: Turn;
  busy: boolean;
  agentName: string;
  color: string;
  mark: string;
  live: LiveFigures | null;
  onEdit: (id: number) => void;
  onRegenerate: (id: number) => void;
}

/**
 * One turn on the ruled transcript. Not a bubble: both speakers share one
 * reading axis. The agent's turns carry its identity monogram in the gutter;
 * yours carry a plain line-art mark, so the two are told apart by shape.
 */
export function TranscriptRow({
  turn,
  busy,
  agentName,
  color,
  mark,
  live,
  onEdit,
  onRegenerate,
}: TranscriptRowProps): React.ReactElement {
  const isUser = turn.role === "user";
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
          <TurnActions
            turn={turn}
            busy={busy}
            onEdit={onEdit}
            onRegenerate={onRegenerate}
          />
        </div>

        {tools.length > 0 ? <ToolReadouts tools={tools} /> : null}

        <TurnBody turn={turn} busy={busy} onRegenerate={onRegenerate} />

        {turn.status === "stopped" ? (
          <p className={s.stoppedNote}>
            <span className={s.stoppedMark} aria-hidden="true" />
            You stopped this reply{turn.content.length > 0 ? " before it finished" : ""}.
            Send again when you&rsquo;re ready.
          </p>
        ) : null}

        {live !== null ? <LiveLine turn={turn} live={live} /> : null}
      </div>
    </article>
  );
}

/** Copy, edit-and-resend, and regenerate — whichever apply to this turn. */
function TurnActions({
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
  const [copied, setCopied] = React.useState(false);
  const isUser = turn.role === "user";
  const streaming = turn.status === "pending";
  const failed = turn.status === "error";
  const canCopy = !failed && turn.content.length > 0 && !streaming;

  const copy = (): void => {
    void navigator.clipboard.writeText(turn.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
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
  );
}

/** The turn's text: a plain line for you, Markdown for the agent, or an error. */
function TurnBody({
  turn,
  busy,
  onRegenerate,
}: {
  turn: Turn;
  busy: boolean;
  onRegenerate: (id: number) => void;
}): React.ReactElement | null {
  if (turn.status === "error") {
    return <TurnError turn={turn} busy={busy} onRegenerate={onRegenerate} />;
  }
  if (turn.role === "user") return <p className={s.userBody}>{turn.content}</p>;
  if (turn.content.length === 0) return null;
  return (
    <div className={s.agentBody}>
      <MarkdownContent content={turn.content} />
    </div>
  );
}

function TurnError({
  turn,
  busy,
  onRegenerate,
}: {
  turn: Turn;
  busy: boolean;
  onRegenerate: (id: number) => void;
}): React.ReactElement {
  const error = describeError(turn.content);
  return (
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
          <Button size="sm" onClick={() => onRegenerate(turn.id)} disabled={busy}>
            <RegenGlyph />
            Try again
          </Button>
        </div>
      </div>
    </div>
  );
}

/** The pending turn's status line: what it is doing, which step, how long. */
function LiveLine({ turn, live }: { turn: Turn; live: LiveFigures }): React.ReactElement {
  return (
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
  );
}
