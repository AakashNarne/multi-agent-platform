"use client";

import * as React from "react";

import { markPulse } from "@/lib/motion/sequences";
import { cn } from "@/lib/utils";

/**
 * The one status indicator in the app.
 *
 * A 6px square, not a dot. Round status lights are the console-app cliché this
 * direction is trying to avoid, and a square also aligns with the 1px grid the
 * rest of the chrome sits on — a circle at this size is two anti-aliased rows
 * of grey wherever it meets a hairline.
 *
 * Colour comes from the `--state-*` roles (THEME.md §state), which is the set
 * that already exists for exactly this and which the accent deliberately does
 * not overlap: a running node and a selected node must not be the same colour.
 */
export type Status =
  | "idle"
  | "queued"
  | "running"
  | "ok"
  | "failed"
  | "cancelled";

const FILL: Record<Status, string> = {
  idle: "bg-state-idle",
  queued: "bg-state-awaiting",
  running: "bg-state-running",
  ok: "bg-state-success",
  failed: "bg-state-failed",
  cancelled: "bg-state-idle",
};

const LABEL: Record<Status, string> = {
  idle: "idle",
  queued: "queued",
  running: "running",
  ok: "ok",
  failed: "failed",
  cancelled: "cancelled",
};

/**
 * `running` is the only state that moves, and it pulses rather than spins:
 * a rail carrying six of these must not turn into a light show, and a pulse
 * survives being scaled down to 6px where a spinner does not. The keyframe
 * reads its duration from the motion singleton, so the user's motion setting
 * and the OS preference both collapse it without this component knowing.
 */
export function StatusMark({
  status,
  className,
  label,
}: {
  status: Status;
  className?: string;
  /** Overrides the visually-hidden text screen readers announce. */
  label?: string;
}): React.ReactElement {
  const ref = React.useRef<HTMLSpanElement>(null);
  const previous = React.useRef(status);

  // One pulse when the state CHANGES, never on mount: a table that flashes
  // every mark on arrival tells the operator nothing, and a table that flashes
  // the one mark that just went from running to failed tells them everything.
  // Run bare rather than through a scope — a roster can hold thirty of these
  // and a scope apiece costs more than the animation does.
  React.useEffect(() => {
    if (previous.current === status) return;
    previous.current = status;
    const el = ref.current;
    if (el === null) return;
    const pulse = markPulse(el);
    return () => {
      pulse?.revert();
    };
  }, [status]);

  return (
    <span
      ref={ref}
      className={cn(
        "inline-block size-1.5 shrink-0 align-middle",
        FILL[status],
        status === "running" && "animate-pulse-mark",
        className,
      )}
      role="img"
      aria-label={label ?? LABEL[status]}
    />
  );
}

/** The mark plus its own mono caption, for the status rail and pane titles. */
export function StatusReadout({
  status,
  children,
  className,
}: {
  status: Status;
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em]",
        className,
      )}
    >
      <StatusMark status={status} />
      {children}
    </span>
  );
}
