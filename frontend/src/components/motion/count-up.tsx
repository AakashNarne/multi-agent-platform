"use client";

/**
 * Animated integer counter.
 *
 * The tween runs over a plain object and writes the formatted result into the
 * element on each frame, so nothing re-renders while it counts. The element
 * renders its final value on the server, which keeps the figure correct before
 * hydration and for anyone whose tiers are collapsed to zero — the animation
 * only ever rewrites text that is already there.
 */

import * as React from "react";
import { animate, utils } from "animejs";

import { tier } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";

export function CountUp({ value }: { value: number }): React.ReactElement {
  // Counting up from the previous value rather than from zero: these tiles
  // refresh on a poll, and restarting at zero every time reads as data
  // reloading rather than as data changing.
  const from = React.useRef(0);

  const { ref } = useAnimeScope<HTMLSpanElement>(
    (self) => {
      const el = self.root as HTMLElement;
      const state = { value: from.current };
      const write = (n: number): void => {
        el.textContent = n.toLocaleString();
      };

      animate(state, {
        value,
        modifier: (v: number) => utils.round(v, 0),
        ...tier("morph"),
        onUpdate: () => write(state.value),
        onComplete: () => {
          write(value);
          from.current = value;
        },
      });
    },
    [value],
  );

  return (
    <span ref={ref} aria-live="polite" aria-atomic="true">
      {value.toLocaleString()}
    </span>
  );
}
