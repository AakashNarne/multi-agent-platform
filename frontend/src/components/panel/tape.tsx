"use client";

import * as React from "react";
import styles from "@/components/panel/panel.module.css";

/**
 * An append-only log surface.
 *
 * The tail behaviour is kept: it follows new rows only while the operator is
 * already at the bottom — scroll up to read something and the tape stops
 * chasing you, scroll back down and it resumes. That is behaviour, not
 * styling. The monospace column geometry and row entrance were visual and were
 * removed in the design reset.
 */

export function Tape({
  children,
  /** Anything that changes when a row is appended; re-checks the tail. */
  tailKey,
}: {
  children: React.ReactNode;
  tailKey?: unknown;
}): React.ReactElement {
  const ref = React.useRef<HTMLDivElement>(null);
  const following = React.useRef(true);

  const onScroll = (e: React.UIEvent<HTMLDivElement>): void => {
    const el = e.currentTarget;
    // 24px of slack: a tape pinned to the exact pixel unsticks on any
    // sub-pixel rounding and then silently stops following.
    following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
  };

  React.useEffect(() => {
    const el = ref.current;
    if (el === null || !following.current) return;
    el.scrollTop = el.scrollHeight;
  }, [tailKey]);

  return (
    <div ref={ref} onScroll={onScroll} className={styles.tape}>
      {children}
    </div>
  );
}

/** One line of tape: time, phase, detail, optional figure. */
export function TapeRow({
  time,
  phase,
  children,
  figure,
  tone = "default",
}: {
  time?: React.ReactNode;
  phase?: React.ReactNode;
  children: React.ReactNode;
  figure?: React.ReactNode;
  tone?: "default" | "muted" | "accent" | "danger";
}): React.ReactElement {
  return (
    <div className={`${styles.tapeRow} ${tone !== "default" ? styles[tone] : ""}`}>
      <span className={styles.tapeTime}>{time}</span>
      <span className={styles.tapePhase}>{phase}</span>
      <span className={styles.tapeBody}>{children}</span>
      <span className={styles.tapeFigure}>{figure}</span>
    </div>
  );
}
