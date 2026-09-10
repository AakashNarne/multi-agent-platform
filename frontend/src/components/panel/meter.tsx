"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A labelled value with its share of the whole drawn beside it.
 *
 * This is the panel's answer to a bar chart for the cases that do not deserve
 * a chart: which tools are granted most often, how many runs each status
 * accounts for, which agents are busiest. Recharts for six values is a
 * kilobyte of SVG and a legend to read; a hairline bar is instant and sits on
 * the same 1px grid as everything else.
 *
 * The bar is `aria-hidden` because the label and the figure beside it already
 * say everything it does — a screen reader gains nothing from being told the
 * width of a div.
 */
export function Meter({
  label,
  value,
  max,
  className,
  barClassName,
  figure,
}: {
  label: React.ReactNode;
  value: number;
  /** The largest value in the set, so bars share one scale. */
  max: number;
  className?: string;
  /** Overrides the accent fill — used to carry status colour. */
  barClassName?: string;
  /** Overrides the right-hand figure when it is not just `value`. */
  figure?: React.ReactNode;
}): React.ReactElement {
  const share = max > 0 ? Math.min(100, (value / max) * 100) : 0;

  return (
    <div className={cn("flex items-center gap-2 py-[3px] text-[11px]", className)}>
      <span className="w-[104px] shrink-0 truncate font-mono text-metadata">
        {label}
      </span>
      <span aria-hidden className="relative h-1.5 min-w-0 flex-1 bg-faint/30">
        <span
          className={cn(
            "absolute inset-y-0 left-0 bg-accent transition-[width] duration-motion-morph ease-morph",
            barClassName,
          )}
          style={{ width: `${share}%` }}
        />
      </span>
      <span className="w-14 shrink-0 text-right font-mono tabular-nums text-secondary">
        {figure ?? value.toLocaleString()}
      </span>
    </div>
  );
}
