"use client";

import * as React from "react";
import { utils } from "animejs";

import { readoutsIn } from "@/lib/motion/sequences";
import { motionIsOff } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { useIsomorphicLayoutEffect } from "@/lib/motion/use-isomorphic-layout-effect";
import { cn } from "@/lib/utils";

/**
 * One labelled value: name on the left, value hard-right, a dotted leader
 * spanning whatever is between them.
 *
 * The leader is not decoration. A column of label/value rows with nothing
 * between them forces the eye to travel across empty space and guess which
 * value belongs to which label — the same problem a table of contents solves
 * the same way. It is drawn as a repeating-linear-gradient on a flexed spacer
 * rather than with `border-bottom: dotted`, so it sits on the text baseline
 * instead of under the whole row.
 */
export function Readout({
  label,
  children,
  className,
  leader = true,
  mono = true,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** Off for rows whose value wraps to more than one line. */
  leader?: boolean;
  /** Off for prose values — names, descriptions, sentences. */
  mono?: boolean;
}): React.ReactElement {
  return (
    <div
      className={cn(
        "flex items-baseline gap-2 py-1 text-[11px] leading-5",
        className,
      )}
    >
      <span className="shrink-0 font-mono uppercase tracking-[0.08em] text-metadata">
        {label}
      </span>
      {leader ? (
        <span
          aria-hidden
          className="min-w-4 flex-1 translate-y-[-3px] self-center border-b border-dotted border-faint"
        />
      ) : (
        <span aria-hidden className="min-w-2 flex-1" />
      )}
      <span
        className={cn(
          "min-w-0 shrink text-right text-secondary",
          mono && "font-mono tabular-nums",
        )}
      >
        {children}
      </span>
    </div>
  );
}

/**
 * A column of readouts under one heading rule.
 *
 * The rows arrive top-to-bottom rather than all at once, which is the whole
 * reason a detail pane feels like it is reporting something rather than
 * swapping text. Pass `animateKey` — usually the id of whatever the pane is
 * describing — so re-selecting in the list beside it replays the sequence;
 * without it the column only animates on mount.
 */
export function ReadoutGroup({
  children,
  className,
  animateKey,
}: {
  children: React.ReactNode;
  className?: string;
  animateKey?: string | number | null;
}): React.ReactElement {
  const { ref } = useAnimeScope<HTMLDivElement>(
    (self) => {
      const root = self.root as HTMLElement | null;
      if (root === null || motionIsOff()) return;
      const rows = Array.from(root.children);
      if (rows.length > 0) readoutsIn(rows);
    },
    [animateKey],
  );

  useIsomorphicLayoutEffect(() => {
    const root = ref.current;
    if (root === null || motionIsOff()) return;
    utils.set(Array.from(root.children), { opacity: 0 });
  }, [animateKey, ref]);

  return (
    <div ref={ref} className={cn("flex flex-col", className)}>
      {children}
    </div>
  );
}
