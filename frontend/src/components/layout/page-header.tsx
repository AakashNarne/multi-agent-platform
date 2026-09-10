import * as React from "react";

import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion/reveal";

/**
 * The micro-label above a heading. Mono, uppercase, tracked out — the same
 * device the sidebar and the header use for their own labels, so a page reads
 * as part of the same surface rather than as a document dropped into it.
 */
export function Eyebrow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <span
      className={cn(
        "block font-mono text-[10px] uppercase tracking-[0.14em] text-muted",
        className,
      )}
    >
      {children}
    </span>
  );
}

interface PageHeaderProps {
  /** Short category label. Names the section, not the page's contents. */
  eyebrow: string;
  /** The page's own heading. `<h2>` — the route title in the chrome is the h1. */
  title: string;
  /** One or two sentences on what this page is for. */
  lede: React.ReactNode;
  /** The page's primary action, right-aligned on wide viewports. */
  action?: React.ReactNode;
}

/**
 * Every route opened with a bare lede paragraph and no heading of its own,
 * which left the whole app with exactly one type size in the content area and
 * the only real title stuck in the 15px sticky chrome. This is that missing
 * level: eyebrow, display heading, lede, and a slot for the one action the
 * page exists to offer.
 *
 * It carries its own Reveal so a route does not have to remember to animate
 * its own first block, and so the arrival is identical everywhere.
 */
export function PageHeader({
  eyebrow,
  title,
  lede,
  action,
}: PageHeaderProps): React.ReactElement {
  return (
    <Reveal>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="max-w-2xl">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tightest">
            {title}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-muted">{lede}</p>
        </div>
        {action ? <div className="shrink-0 pb-0.5">{action}</div> : null}
      </div>
    </Reveal>
  );
}
