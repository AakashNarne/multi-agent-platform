"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * The document-scroll layout model, and the reason it exists.
 *
 * The first instrument-panel pass put every route inside a fixed 100dvh shell
 * and gave each pane `h-full`. That is the right model for an editor whose
 * canvas must not move, and the wrong one for everything else: a pane sized to
 * the viewport rather than to its content is guaranteed to be mostly empty
 * whenever the data is sparse, and sparse is the normal state of a fresh
 * install. Three agents in a roster left roughly six hundred vertical pixels
 * of nothing, on every route, permanently.
 *
 * So the eight list/detail routes scroll as a document. `<main>` already
 * scrolls (layout.tsx's PageTransition owns `overflow-y-auto`); what changes
 * here is that the page inside it stacks content-height bands down that scroll
 * instead of trying to fill one screen. Nothing is stretched to fit, so
 * nothing is empty. `/workflows/[id]` keeps the fixed viewport — a React Flow
 * canvas genuinely needs stable bounds.
 *
 * Bands sit on the canvas with real space between them, and each one is its
 * own rounded surface carrying a contact shadow. The first pass put them on a
 * `gap-px` hairline field instead — every section sharing one 1px rule with
 * its neighbour, edge to edge, no ground visible anywhere. That is how an
 * oscilloscope is laid out and it is not how a product is: with no gutter,
 * nothing on screen has a shape, so every screen reads as one undifferentiated
 * slab regardless of how good the contents are. The gutter IS the design here;
 * it is most of what separates "dense instrument" from "dense product".
 */

/* -------------------------------------------------------------------------- */
/* identity hue                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Each route gets one hue, taken from the categorical chart ramp, and spends
 * it in exactly one place: its display headline.
 *
 * The ramp is the right source because it is already defined as five mutually
 * distinguishable, contrast-checked hues that are deliberately NOT the brand
 * accent and NOT the state palette — so a route headline can never be confused
 * with a running indicator or a primary action. Related routes share a hue on
 * purpose: the two agent surfaces read as one place, as do the two workflow
 * surfaces.
 */
export type RouteHue = 1 | 2 | 3 | 4 | 5;

const HUE_TEXT: Record<RouteHue, string> = {
  1: "text-chart-1",
  2: "text-chart-2",
  3: "text-chart-3",
  4: "text-chart-4",
  5: "text-chart-5",
};

const HUE_BG: Record<RouteHue, string> = {
  1: "bg-chart-1",
  2: "bg-chart-2",
  3: "bg-chart-3",
  4: "bg-chart-4",
  5: "bg-chart-5",
};

/** Text in the route's identity hue. Headlines and rule marks only. */
export function hueText(hue: RouteHue): string {
  return HUE_TEXT[hue];
}

/** Fill in the route's identity hue. */
export function hueBg(hue: RouteHue): string {
  return HUE_BG[hue];
}

/* -------------------------------------------------------------------------- */
/* shell                                                                       */
/* -------------------------------------------------------------------------- */

/**
 * The scrolling page body. Bands are its children.
 *
 * `min-h-full` rather than `h-full`: a short page still paints canvas to the
 * bottom of the viewport, a long one grows past it. The bands end where the
 * content ends and the rest is ground — which is what a page ending looks
 * like, so there is no blanking plate to draw here any more.
 */
export function RouteShell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <div
      className={cn(
        "flex min-h-full w-full flex-col gap-3 bg-canvas p-3 sm:gap-4 sm:p-4",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * A content-height section of a route. The replacement for `Pane` on scrolling
 * routes — same title-bar chrome, but it is sized by what is inside it and it
 * never scrolls independently, so it cannot contain a void.
 *
 * Deliberately no `blank` prop. A blanking plate is what you reach for when a
 * surface is taller than its content, and a band never is.
 */
export function Band({
  title,
  meta,
  flush = false,
  bodyClassName,
  className,
  children,
  ...props
}: {
  title?: React.ReactNode;
  meta?: React.ReactNode;
  flush?: boolean;
  bodyClassName?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, "title">): React.ReactElement {
  return (
    <section
      className={cn(
        "min-w-0 overflow-hidden rounded-surface border border-faint bg-elevated shadow-contact",
        className,
      )}
      {...props}
    >
      {title !== undefined || meta !== undefined ? (
        <header className="flex h-9 items-center justify-between gap-3 border-b border-faint bg-panel px-4">
          {typeof title === "string" ? (
            <span className="truncate font-mono text-label uppercase text-metadata">
              {title}
            </span>
          ) : (
            title
          )}
          {meta !== undefined ? (
            <div className="flex shrink-0 items-center gap-2 font-mono text-label uppercase text-metadata">
              {meta}
            </div>
          ) : null}
        </header>
      ) : null}
      <div className={cn(flush ? "" : "p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

/**
 * A row of bands side by side, sharing the page gutter. Each child is a
 * `Band`.
 *
 * `items-stretch` so bands in a row end level with each other — a row of
 * ragged-bottom bands is what made the old dashboard's right column stop
 * halfway down the screen. Below `lg` every row collapses to one column, so a
 * narrow window stacks rather than crushes.
 *
 * The column shapes are a closed set rather than a free-form
 * `grid-template-columns` string: Tailwind only emits classes it can see in
 * the source, so a computed value would silently produce no CSS at all.
 */
export type BandCols = "1-1" | "1-1-1" | "1-1-1-1" | "2-1" | "1-2" | "3-2";

const BAND_COLS: Record<BandCols, string> = {
  "1-1": "lg:grid-cols-2",
  "1-1-1": "lg:grid-cols-3",
  "1-1-1-1": "lg:grid-cols-2 xl:grid-cols-4",
  "2-1": "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]",
  "1-2": "lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]",
  "3-2": "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]",
};

export function BandRow({
  cols = "1-1",
  children,
  className,
}: {
  cols?: BandCols;
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <div
      className={cn(
        "grid grid-cols-1 items-stretch gap-3 sm:gap-4",
        BAND_COLS[cols],
        className,
      )}
    >
      {children}
    </div>
  );
}
