"use client";

import * as React from "react";

import { Blanking } from "@/components/panel/blanking";
import { cn } from "@/lib/utils";

/**
 * A pane is what a card used to be, minus everything that made it a card.
 *
 * No radius, no shadow, no lift on hover. A 1px hairline, one step up the
 * surface ladder, and a 24px title bar that carries the pane's name on the
 * left and its live meta on the right — run counts, filters, a zoom level.
 * The title bar is the point: on a card the title is content, and on an
 * instrument it is chrome, which is why it gets its own strip and its own
 * background step rather than sitting inside the padding.
 *
 * Panes are built to fill. The default is `h-full` with the body scrolling
 * inside, so a pane inside a split or a grid cell never grows the page — the
 * shell is a fixed 100dvh and scrolling belongs to pane bodies.
 *
 * And a pane that fills is a pane that can be mostly empty, so the body is a
 * flex column ending in a blanking plate. That is deliberately the default
 * rather than something each route remembers: the routes that forgot it are
 * exactly the ones that read as unfinished. Pass `blank={false}` where the
 * body owns its own vertical space (a canvas, a grid, a pane whose content
 * always overflows).
 */

export function PaneTitle({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <span
      className={cn(
        "truncate font-mono text-[10px] uppercase tracking-[0.1em] text-metadata",
        className,
      )}
    >
      {children}
    </span>
  );
}

// `title` is widened from the DOM attribute (string) to a node, so a pane
// header can carry a mark or a count beside its name. The native tooltip
// attribute is not something a pane frame should be setting anyway.
interface PaneProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  /** Left-hand label in the title bar. Omit for a bare bordered surface. */
  title?: React.ReactNode;
  /** Right-hand slot: counts, filters, controls. Kept to one line. */
  meta?: React.ReactNode;
  /** Removes the body's own padding, for tables and canvases that bleed. */
  flush?: boolean;
  /** Applied to the scrolling body rather than the pane frame. */
  bodyClassName?: string;
  /** Fill leftover body height with the blanking plate. On by default. */
  blank?: boolean;
}

export const Pane = React.forwardRef<HTMLElement, PaneProps>(
  (
    {
      title,
      meta,
      flush = false,
      blank = true,
      bodyClassName,
      className,
      children,
      ...props
    },
    ref,
  ) => (
    <section
      ref={ref}
      className={cn(
        "flex h-full min-h-0 min-w-0 flex-col border border-faint bg-elevated",
        className,
      )}
      {...props}
    >
      {title !== undefined || meta !== undefined ? (
        <header className="flex h-6 shrink-0 items-center justify-between gap-3 border-b border-faint bg-panel px-2.5">
          {typeof title === "string" ? <PaneTitle>{title}</PaneTitle> : title}
          {meta !== undefined ? (
            <div className="flex shrink-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-metadata">
              {meta}
            </div>
          ) : null}
        </header>
      ) : null}
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col overflow-auto",
          flush ? "" : "p-4",
          bodyClassName,
        )}
      >
        {children}
        {blank ? <Blanking /> : null}
      </div>
    </section>
  ),
);
Pane.displayName = "Pane";

/**
 * A titled block INSIDE a pane — a group of readouts, one chart in a wall of
 * them. Deliberately lighter than a pane: a label and a rule, no border box,
 * because nesting one bordered surface inside another is how a panel starts
 * looking like a stack of cards again.
 */
export function PaneSection({
  label,
  meta,
  children,
  className,
}: {
  label: string;
  meta?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <section className={cn("min-w-0", className)}>
      <div className="mb-2 flex items-baseline justify-between gap-3 border-b border-faint pb-1.5">
        <PaneTitle>{label}</PaneTitle>
        {meta !== undefined ? (
          <span className="shrink-0 font-mono text-[10px] tabular-nums text-metadata">
            {meta}
          </span>
        ) : null}
      </div>
      {children}
    </section>
  );
}
