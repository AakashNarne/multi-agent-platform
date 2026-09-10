"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { useMotionLevel } from "@/components/preferences/motion-provider";
import { MOTION_HINTS, MOTION_LABELS, MOTION_LEVELS } from "@/lib/motion/level";

/**
 * Motion-level picker. A radiogroup for the same reason the theme picker is
 * one: three mutually exclusive values with no content panel behind them.
 *
 * Segmented rather than the theme picker's swatch row — there is nothing to
 * preview here, and a colour swatch for "off" would be meaningless. The hint
 * line under the row changes with the selection instead, which is where the
 * "your system may already have asked for less" caveat belongs.
 */
export function MotionSelector(): React.ReactElement {
  const { level, setLevel } = useMotionLevel();

  return (
    <div className="space-y-2">
      <div
        role="radiogroup"
        aria-label="Motion"
        className="flex gap-1 border border-faint bg-panel p-1"
      >
        {MOTION_LEVELS.map((name) => {
          const active = level === name;
          return (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setLevel(name)}
              className={cn(
                "flex-1 px-3 py-1.5 text-xs font-medium",
                "transition-colors duration-motion-standard ease-morph",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-elevated text-foreground "
                  : "text-muted hover:text-foreground",
              )}
            >
              {MOTION_LABELS[name]}
            </button>
          );
        })}
      </div>
      <p className="text-xs leading-relaxed text-muted">
        {MOTION_HINTS[level]}
      </p>
    </div>
  );
}
