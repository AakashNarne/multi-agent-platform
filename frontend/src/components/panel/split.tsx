"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Two panes and a draggable 1px gutter.
 *
 * The ratio is persisted per `storageKey`, because a split whose size resets
 * on every navigation is worse than no split at all — the whole point of
 * giving the operator a gutter is that they get to keep the layout they chose.
 *
 * Implementation notes worth keeping:
 *
 *   - `grid-template-*` with an `fr` on each side rather than a width on one:
 *     both children then participate in min-content sizing and neither can be
 *     squeezed to zero by a long unbreakable string.
 *   - Pointer capture on the gutter, so a fast drag that leaves the element
 *     keeps tracking. Without it the gutter drops the drag the moment the
 *     cursor outruns the layout.
 *   - The ratio is written to a CSS custom property during the drag and only
 *     committed to state on release: React re-rendering both panes on every
 *     pointermove is what makes hand-rolled splitters feel cheap.
 *   - Keyboard resizing is real (arrows, Home/End) because the gutter is a
 *     `separator` and a pointer-only control here would be the one part of
 *     the shell that cannot be operated without a mouse.
 */

const MIN = 0.15;
const MAX = 0.85;
const STEP = 0.02;

function clamp(v: number): number {
  return Math.min(MAX, Math.max(MIN, v));
}

function storageKeyFor(key: string): string {
  return `map:split:${key}`;
}

function readStored(key: string, fallback: number): number {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(storageKeyFor(key));
    if (raw === null) return fallback;
    const n = Number.parseFloat(raw);
    return Number.isFinite(n) ? clamp(n) : fallback;
  } catch {
    return fallback;
  }
}

export function Split({
  storageKey,
  defaultRatio = 0.4,
  direction = "horizontal",
  first,
  second,
  className,
  label,
}: {
  /** Identifies the persisted ratio. Unique per surface, not per route. */
  storageKey: string;
  /** Fraction of the axis given to `first` before the operator moves it. */
  defaultRatio?: number;
  direction?: "horizontal" | "vertical";
  first: React.ReactNode;
  second: React.ReactNode;
  className?: string;
  /** Names the gutter for assistive tech, e.g. "Runs list and detail". */
  label: string;
}): React.ReactElement {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = React.useState(defaultRatio);
  const [dragging, setDragging] = React.useState(false);

  // Read after mount, not during render: localStorage is not available on the
  // server, and seeding state from it directly would make the first client
  // render disagree with the server's and throw a hydration mismatch.
  React.useEffect(() => {
    setRatio(readStored(storageKey, defaultRatio));
  }, [storageKey, defaultRatio]);

  const commit = React.useCallback(
    (next: number) => {
      const v = clamp(next);
      setRatio(v);
      try {
        window.localStorage.setItem(storageKeyFor(storageKey), String(v));
      } catch {
        // A locked-down profile with no storage still gets a working splitter,
        // it just forgets the ratio between visits.
      }
    },
    [storageKey],
  );

  const ratioAt = React.useCallback(
    (clientX: number, clientY: number): number | null => {
      const root = rootRef.current;
      if (root === null) return null;
      const box = root.getBoundingClientRect();
      const span = direction === "horizontal" ? box.width : box.height;
      if (span === 0) return null;
      const offset =
        direction === "horizontal" ? clientX - box.left : clientY - box.top;
      return clamp(offset / span);
    },
    [direction],
  );

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (!dragging) return;
    const next = ratioAt(e.clientX, e.clientY);
    if (next === null) return;
    // Straight to the DOM during the drag; state catches up on release.
    rootRef.current?.style.setProperty("--split", String(next));
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (!dragging) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    setDragging(false);
    const next = ratioAt(e.clientX, e.clientY);
    if (next !== null) commit(next);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    const back = direction === "horizontal" ? "ArrowLeft" : "ArrowUp";
    const fwd = direction === "horizontal" ? "ArrowRight" : "ArrowDown";
    if (e.key === back) commit(ratio - STEP);
    else if (e.key === fwd) commit(ratio + STEP);
    else if (e.key === "Home") commit(MIN);
    else if (e.key === "End") commit(MAX);
    else return;
    e.preventDefault();
  };

  const horizontal = direction === "horizontal";

  return (
    <div
      ref={rootRef}
      style={{ "--split": ratio } as React.CSSProperties}
      className={cn(
        "grid h-full min-h-0 min-w-0",
        horizontal
          ? "grid-cols-[calc(var(--split)*100%)_1px_minmax(0,1fr)]"
          : "grid-rows-[calc(var(--split)*100%)_1px_minmax(0,1fr)]",
        className,
      )}
    >
      <div className="min-h-0 min-w-0 overflow-hidden">{first}</div>

      <div
        role="separator"
        aria-label={label}
        aria-orientation={horizontal ? "vertical" : "horizontal"}
        aria-valuenow={Math.round(ratio * 100)}
        aria-valuemin={Math.round(MIN * 100)}
        aria-valuemax={Math.round(MAX * 100)}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onKeyDown={onKeyDown}
        className={cn(
          "relative bg-faint transition-colors duration-motion-standard ease-morph",
          "focus-visible:outline-none focus-visible:bg-accent",
          dragging ? "bg-accent" : "hover:bg-border-strong",
          horizontal ? "cursor-col-resize" : "cursor-row-resize",
          // The hit area is wider than the line. A 1px pointer target is a
          // 1px pointer target however good the rest of the design is.
          horizontal
            ? "before:absolute before:inset-y-0 before:-left-1 before:-right-1 before:content-['']"
            : "before:absolute before:inset-x-0 before:-top-1 before:-bottom-1 before:content-['']",
        )}
      />

      <div className="min-h-0 min-w-0 overflow-hidden">{second}</div>
    </div>
  );
}
