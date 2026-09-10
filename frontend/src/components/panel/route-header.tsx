"use client";

import * as React from "react";

import { hueBg, hueText, type RouteHue } from "@/components/panel/route";
import { headlineIn } from "@/lib/motion/sequences";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { cn } from "@/lib/utils";

/**
 * The masthead every scrolling route opens with.
 *
 * Three jobs, in the order they matter:
 *
 *  1. Give the screen a place for the eye to land. A 32px display headline in
 *     the route's own hue, against a field where everything else is 11–13px
 *     grey. The app had no such element anywhere before — every surface opened
 *     at the same weight as its own footnotes, which is the mechanical reason
 *     it read as flat rather than dense.
 *  2. Say what the route is for, once, in a sentence at readable measure.
 *  3. Carry the route's live numbers, so the first band is already telling the
 *     operator something rather than introducing something.
 *
 * The headline animates in per character on mount. That is a real orchestrated
 * moment rather than decoration — it is the one place a route says "this is
 * where you are" — and it is skipped entirely when the tiers are collapsed,
 * because splitting a heading into spans to animate them at 0.001ms is pure
 * cost.
 */

export interface HeaderStat {
  label: string;
  value: React.ReactNode;
  /** Optional mark or unit rendered after the value, in metadata grey. */
  suffix?: React.ReactNode;
}

export function RouteHeader({
  hue,
  title,
  lede,
  stats = [],
  actions,
}: {
  hue: RouteHue;
  title: string;
  /** One sentence. Kept under ~65 characters of measure by the layout. */
  lede: string;
  /** Live numbers for this route. Four or fewer; more becomes a band. */
  stats?: HeaderStat[];
  /** Route-level controls, right-aligned beside the headline. */
  actions?: React.ReactNode;
}): React.ReactElement {
  const scope = useAnimeScope<HTMLElement>((self) => {
    const heading = self.root?.querySelector<HTMLElement>("[data-headline]");
    if (heading === null || heading === undefined) return;
    const split = headlineIn(heading);
    if (split === null) return;
    return () => split.revert();
  }, [title]);

  return (
    <header
      ref={scope.ref}
      className="relative overflow-hidden rounded-surface border border-faint bg-elevated shadow-contact"
    >
      {/*
        The sweep. A single hairline in the route's hue crossing the masthead
        on the ambient clock — the one piece of non-data motion in the app, and
        it earns its place by being what makes an idle screen read as powered
        rather than paused. It stops dead (0s, not a faster loop) at motion
        levels reduced and off.
      */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-px w-full animate-sweep opacity-60",
          hueBg(hue),
        )}
      />

      <div className="flex flex-col gap-5 px-6 py-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1
            data-headline
            className={cn(
              "font-display text-display font-semibold",
              hueText(hue),
            )}
          >
            {title}
          </h1>
          <p className="mt-1.5 max-w-[62ch] text-body text-secondary">{lede}</p>
        </div>
        {actions !== undefined ? (
          <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
        ) : null}
      </div>

      {stats.length > 0 ? (
        <dl className="grid grid-cols-2 border-t border-faint sm:grid-cols-4">
          {stats.map((s, i) => (
            <div
              key={s.label}
              className={cn(
                "flex min-w-0 flex-col gap-0.5 px-6 py-3",
                i > 0 && "border-l border-faint",
                i === 2 && "sm:border-l max-sm:border-l-0",
              )}
            >
              <dt className="truncate font-mono text-label uppercase text-metadata">
                {s.label}
              </dt>
              <dd className="flex items-baseline gap-1.5 font-mono text-section tabular-nums text-foreground">
                {s.value}
                {s.suffix !== undefined ? (
                  <span className="text-label uppercase text-metadata">
                    {s.suffix}
                  </span>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </header>
  );
}
