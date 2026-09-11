"use client";

/**
 * A number that settles into place instead of swapping.
 *
 * Spring, not a tier: the point of animating a counter at all is that the
 * operator sees WHICH WAY it moved and roughly how far, and a fixed-duration
 * tween gives every change the same weight. A spring overshoots slightly on a
 * big jump and barely moves on a small one, which is the information.
 *
 * Two things it must not do. It must not animate on first paint from zero —
 * a dashboard whose every figure counts up on arrival is a slot machine, and
 * the first value is not a change. And it must not desync from the server
 * value if a spring is interrupted mid-flight, so the DOM write is always the
 * rounded animated value and the final frame is the target exactly.
 */

import { animate } from "animejs";
import * as React from "react";

import { motionIsOff } from "@/lib/motion/tiers";
import { springTier } from "@/lib/motion/springs";

export function CountUp({
  value,
  format = (n: number): string => n.toLocaleString(),
}: {
  value: number;
  format?: (n: number) => string;
}): React.ReactElement {
  const ref = React.useRef<HTMLSpanElement>(null);
  const shown = React.useRef(value);
  const mounted = React.useRef(false);

  React.useEffect(() => {
    const el = ref.current;
    if (el === null) return;

    // First paint is not a change.
    if (!mounted.current) {
      mounted.current = true;
      shown.current = value;
      el.textContent = format(value);
      return;
    }
    if (shown.current === value) return;

    if (motionIsOff()) {
      shown.current = value;
      el.textContent = format(value);
      return;
    }

    const state = { n: shown.current };
    const anim = animate(state, {
      n: value,
      ...springTier("settle"),
      onUpdate: () => {
        shown.current = state.n;
        el.textContent = format(Math.round(state.n));
      },
      onComplete: () => {
        shown.current = value;
        el.textContent = format(value);
      },
    });
    return () => {
      anim.revert();
    };
  }, [value, format]);

  // Server and first client render agree: both print the value plainly, so
  // this never contributes a hydration mismatch.
  return (
    <span ref={ref} className="tabular-nums">
      {format(value)}
    </span>
  );
}
