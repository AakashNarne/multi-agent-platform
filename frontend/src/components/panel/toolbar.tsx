"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * The controls that live in a pane's title bar.
 *
 * They are deliberately not `components/ui/button`. That button is sized for
 * a form — 32px tall with a 12px label — and a 24px title bar cannot hold one
 * without either clipping it or growing the bar to the height of a toolbar,
 * which is the card chrome this direction removed. These are the same 10px
 * mono vocabulary as the pane title itself, so a control reads as part of the
 * bar rather than as something dropped into it.
 */

export const TOOL_BUTTON =
  "flex items-center gap-1 border border-faint px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-metadata transition-colors duration-motion-standard ease-morph hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40";

export const ToolButton = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement>
>(({ className, type = "button", ...props }, ref) => (
  <button
    ref={ref}
    type={type}
    className={cn(TOOL_BUTTON, className)}
    {...props}
  />
));
ToolButton.displayName = "ToolButton";

const SEGMENT =
  "border-l border-faint px-1.5 py-0.5 first:border-l-0 transition-colors duration-motion-standard ease-morph focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring";

/**
 * A filter as a row of hard-edged cells rather than a select. Every option is
 * visible, so the operator can see what the pane is *not* showing without
 * opening anything — which is the whole argument for a panel over a form.
 */
export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{ label: string; value: T }>;
  value: T;
  onChange: (v: T) => void;
}): React.ReactElement {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-metadata">{label}</span>
      <div
        role="group"
        aria-label={label}
        className="flex border border-faint bg-canvas"
      >
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              SEGMENT,
              value === o.value
                ? "bg-accent text-accent-foreground"
                : "text-metadata hover:bg-hover hover:text-foreground",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
