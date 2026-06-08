"use client";

import * as React from "react";
import {
  animate,
  useMotionValue,
  useReducedMotion,
  useTransform,
  motion,
} from "motion/react";

/**
 * Animated integer counter driven entirely by a motion value — no React state
 * per frame, so it never re-renders the tree while running. Feedback motive:
 * a freshly-loaded metric ticks up to its value rather than popping in.
 */
export function CountUp({ value }: { value: number }): React.ReactElement {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (v) => Math.round(v).toLocaleString());

  React.useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, {
      duration: 0.9,
      ease: [0.16, 1, 0.3, 1],
    });
    return () => controls.stop();
  }, [value, reduce, mv]);

  return (
    <motion.span aria-live="polite" aria-atomic="true">
      {rounded}
    </motion.span>
  );
}
