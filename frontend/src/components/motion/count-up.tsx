"use client";

import * as React from "react";
import {
  animate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
} from "motion/react";

/**
 * Animated integer counter. Driven by a motion value for the tween itself,
 * but mirrored into React state via useMotionValueEvent so the displayed
 * text is a real re-render rather than relying on motion's DOM-mutation
 * binding for children — that binding did not reliably reflect updates when
 * `value` changed after mount (e.g. data arriving after initial paint).
 */
export function CountUp({ value }: { value: number }): React.ReactElement {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const [display, setDisplay] = React.useState(() => Math.round(mv.get()));

  useMotionValueEvent(mv, "change", (v) => setDisplay(Math.round(v)));

  React.useEffect(() => {
    if (reduce) {
      mv.set(value);
      setDisplay(value);
      return;
    }
    const controls = animate(mv, value, {
      duration: 0.9,
      ease: [0.16, 1, 0.3, 1],
    });
    return () => controls.stop();
  }, [value, reduce, mv]);

  return (
    <span aria-live="polite" aria-atomic="true">
      {display.toLocaleString()}
    </span>
  );
}
