"use client";

import * as React from "react";

import { tapeRowIn } from "@/lib/motion/sequences";
import { cn } from "@/lib/utils";

/**
 * An append-only log surface: monospace, column-aligned, auto-tailing.
 *
 * The behaviour that matters is the tail. It follows new rows only while the
 * operator is already at the bottom — scroll up to read something and the tape
 * stops chasing you, scroll back down and it resumes. A log that yanks you to
 * the bottom mid-read is unusable, and one that never follows makes you chase
 * a live run by hand.
 *
 * `Tape.Row` fixes the column geometry so every producer — the run console,
 * the runs list, the workflow output pane — lines its timestamps up on the
 * same grid.
 */

export function Tape({
  children,
  className,
  /** Anything that changes when a row is appended; re-checks the tail. */
  tailKey,
}: {
  children: React.ReactNode;
  className?: string;
  tailKey?: unknown;
}): React.ReactElement {
  const ref = React.useRef<HTMLDivElement>(null);
  const following = React.useRef(true);

  const onScroll = (e: React.UIEvent<HTMLDivElement>): void => {
    const el = e.currentTarget;
    // 24px of slack: a tape pinned to the exact pixel unsticks on any
    // sub-pixel rounding and then silently stops following.
    following.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < 24;
  };

  React.useEffect(() => {
    const el = ref.current;
    if (el === null || !following.current) return;
    el.scrollTop = el.scrollHeight;
  }, [tailKey]);

  return (
    <div
      ref={ref}
      onScroll={onScroll}
      className={cn(
        "h-full min-h-0 overflow-y-auto font-mono text-[11px] leading-[1.6]",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * One line of tape: fixed-width time gutter, fixed-width phase label, then the
 * detail taking the rest, then an optional right-aligned figure.
 */
export function TapeRow({
  time,
  phase,
  children,
  figure,
  tone = "default",
  className,
}: {
  time?: React.ReactNode;
  phase?: React.ReactNode;
  children: React.ReactNode;
  figure?: React.ReactNode;
  tone?: "default" | "muted" | "accent" | "danger";
  className?: string;
}): React.ReactElement {
  const ref = React.useRef<HTMLDivElement>(null);

  // Mount only. A tape appends one line at a time, so "on mount" and "on
  // arrival" are the same event, and there is nothing to stagger against.
  React.useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const entrance = tapeRowIn(el);
    return () => {
      entrance?.revert();
    };
  }, []);

  return (
    <div
      ref={ref}
      className={cn(
        "flex items-baseline gap-3 border-b border-faint/40 px-2.5 py-1",
        // Sized here rather than inherited from `Tape`: rows are also used
        // standalone inside a pane section, and a row that changes typeface
        // depending on its parent is not a row.
        "font-mono text-[11px] leading-[1.6]",
        tone === "muted" && "text-metadata",
        tone === "accent" && "text-accent-text",
        tone === "danger" && "text-destructive",
        className,
      )}
    >
      <span className="w-[60px] shrink-0 tabular-nums text-metadata">
        {time}
      </span>
      {phase !== undefined ? (
        <span className="w-[78px] shrink-0 truncate uppercase tracking-[0.08em] text-metadata">
          {phase}
        </span>
      ) : null}
      <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
        {children}
      </span>
      {figure !== undefined ? (
        <span className="shrink-0 tabular-nums text-metadata">{figure}</span>
      ) : null}
    </div>
  );
}
