"use client";

import * as React from "react";
import { motion, useMotionValue, useSpring, useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

interface MagneticProps {
  children: React.ReactNode;
  className?: string;
  /** How strongly the element follows the cursor (0..1). */
  strength?: number;
}

/**
 * Wraps an interactive element so it physically pulls toward the cursor with
 * spring damping, then settles back on leave. Offset is held in motion values
 * (no per-frame re-render). Renders an inert span under reduced motion.
 */
export function Magnetic({
  children,
  className,
  strength = 0.4,
}: MagneticProps): React.ReactElement {
  const reducedMotionPreferred = useReducedMotion();
  // Gate on `mounted` so the server render and the client's first render
  // produce the same element/attributes; the reduced-motion branch only
  // takes effect post-hydration (see InteractiveCard for the same fix).
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);
  const reduce = mounted && reducedMotionPreferred;
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 16, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 220, damping: 16, mass: 0.4 });

  if (reduce) {
    return <span className={cn("inline-flex", className)}>{children}</span>;
  }

  function handleMove(e: React.PointerEvent<HTMLSpanElement>): void {
    const r = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  }

  function handleLeave(): void {
    x.set(0);
    y.set(0);
  }

  return (
    <motion.span
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{ x: sx, y: sy }}
      className={cn("inline-flex", className)}
    >
      {children}
    </motion.span>
  );
}
