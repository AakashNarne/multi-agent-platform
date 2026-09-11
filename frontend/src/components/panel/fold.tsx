"use client";

/**
 * The opening fold of a route.
 *
 * Every screen here answers one question, and the fold is where that answer is
 * stated — as a sentence in the largest type the app has, over the route's own
 * centrepiece, with the supporting figures beneath it. The alternative, a row
 * of equal-weight summary tiles, contains no answer at all: the reader has to
 * do the comparison the screen should have done for them.
 *
 * The headline is a real sentence about THIS install ("Everything is idle",
 * "3 runs are in flight"), never the route's own name. A page whose largest
 * type restates the nav item the operator just clicked has spent its loudest
 * element on nothing.
 *
 * Layout notes that are load-bearing rather than taste:
 *  - the centrepiece needs an explicit width. An absolutely positioned box with
 *    only insets is shrink-to-fit, and a canvas measures itself FROM that box,
 *    so inset-plus-aspect alone resolves to zero and nothing renders.
 *  - the scrim is radial, not linear. The centrepiece sits behind the text
 *    rather than beside it, and a linear fade either washes out its far edge or
 *    leaves the headline sitting on top of marks.
 */

import * as React from "react";

import { Band, type RouteHue } from "@/components/panel/route";
import { Headline } from "@/components/panel/headline";
import { cn } from "@/lib/utils";

/**
 * Headline colour, in the route's identity hue. The SATURATED `-display`
 * sibling rather than `chart-N`: the fold's headline is 44px and up, which is
 * past the large-text threshold where that ramp is the one that applies.
 * Anything at label size or below must take `chart-N` instead.
 */
const HUE_HEADLINE: Record<RouteHue, string> = {
  1: "text-display-1",
  2: "text-display-2",
  3: "text-display-3",
  4: "text-display-4",
  5: "text-display-5",
};

/** The CSS custom property a MarkField should paint this route's marks with. */
export function fieldHue(hue: RouteHue): string {
  return `--chart-${hue}-display`;
}

export interface FoldFigure {
  label: string;
  value: React.ReactNode;
}

export function Fold({
  headline,
  lede,
  hue,
  figures,
  actions,
  children,
  fit = "square",
  className,
}: {
  headline: string;
  hue: RouteHue;
  lede: React.ReactNode;
  figures?: readonly FoldFigure[];
  actions?: React.ReactNode;
  /** The route's centrepiece. Rendered behind the text, cropped by the band. */
  children?: React.ReactNode;
  /**
   * How the centrepiece is sized inside the fold.
   *  - `square`: a square box, offset right. Correct for a `dial`, which has a
   *    radius and would go oval in anything else.
   *  - `cover`: the whole fold. Correct for a `grid`, whose columns grow from
   *    the BOTTOM edge — in a square box taller than the fold, that edge is
   *    cropped away and the lit marks are exactly the ones you cannot see.
   */
  fit?: "square" | "cover";
  className?: string;
}): React.ReactElement {
  return (
    <Band flush className={cn("relative isolate overflow-hidden", className)}>
      {children === undefined ? null : (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <div
            className={
              fit === "cover"
                ? "absolute inset-0"
                : "absolute left-[62%] top-1/2 aspect-square w-[min(140%,56rem)] -translate-x-1/2 -translate-y-1/2"
            }
          >
            {children}
          </div>
        </div>
      )}

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            "radial-gradient(115% 90% at 4% 52%, hsl(var(--bg-elevated)) 0%, hsl(var(--bg-elevated) / 0.94) 34%, hsl(var(--bg-elevated) / 0.55) 58%, transparent 78%)",
        }}
      />

      <div className="relative z-10 flex min-h-[26rem] flex-col justify-center gap-6 p-8 sm:min-h-[34rem] sm:p-14">
        <Headline
          className={cn("max-w-[15ch] text-hero font-semibold", HUE_HEADLINE[hue])}
          as="h1"
        >
          {headline}
        </Headline>

        <p className="max-w-[54ch] text-lede text-muted">{lede}</p>

        {figures === undefined || figures.length === 0 ? null : (
          // Hairline-separated rather than boxed: four boxes here would be the
          // summary-card row this fold exists to replace.
          <dl className="flex flex-wrap items-stretch gap-x-8 gap-y-5 pt-2">
            {figures.map((figure, i) => (
              <div
                key={figure.label}
                className={
                  i === 0
                    ? "min-w-[7rem] pr-2"
                    : "min-w-[7rem] border-l border-faint pl-8"
                }
              >
                <dt className="font-mono text-label uppercase text-metadata">
                  {figure.label}
                </dt>
                <dd className="font-display text-title tabular-nums text-foreground">
                  {figure.value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {actions === undefined ? null : (
          <div className="flex flex-wrap gap-2 pt-3">{actions}</div>
        )}
      </div>
    </Band>
  );
}

/** The fold's primary action. One per route, and it is the route's verb. */
export function FoldAction({
  children,
  onClick,
  tone = "primary",
  ...props
}: {
  children: React.ReactNode;
  tone?: "primary" | "secondary";
} & React.ButtonHTMLAttributes<HTMLButtonElement>): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-control px-3.5 py-2 text-dense",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        tone === "primary"
          ? "bg-accent font-medium text-accent-foreground transition-transform hover:-translate-y-px"
          : "border border-faint text-muted transition-colors hover:border-border-strong hover:text-foreground",
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** Same shape as FoldAction, for a link rather than a button. */
export const FOLD_LINK = {
  primary:
    "inline-flex items-center gap-2 rounded-control bg-accent px-3.5 py-2 text-dense font-medium text-accent-foreground transition-transform hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  secondary:
    "inline-flex items-center gap-2 rounded-control border border-faint px-3.5 py-2 text-dense text-muted transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
} as const;
