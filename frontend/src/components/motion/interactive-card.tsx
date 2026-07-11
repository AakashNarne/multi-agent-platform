"use client";

import * as React from "react";
import {
  motion,
  useMotionValue,
  useMotionTemplate,
  useSpring,
  useTransform,
  useReducedMotion,
} from "motion/react";

import { cn } from "@/lib/utils";

interface InteractiveCardProps {
  children: React.ReactNode;
  className?: string;
  /** 3D tilt toward the cursor. Off by default (spotlight only). */
  tilt?: boolean;
  /** Max tilt in degrees. */
  maxTilt?: number;
}

const CARD_BASE =
  "relative overflow-hidden rounded-lg border border-faint bg-panel shadow-sm edge-highlight";

/**
 * Card surface with pointer physics: an amber spotlight tracks the cursor and
 * (optionally) the whole card tilts toward it. Driven entirely by motion
 * values + springs so the React tree never re-renders while the pointer moves.
 * Isolated client leaf; collapses to a plain static card under reduced motion.
 */
export function InteractiveCard({
  children,
  className,
  tilt = false,
  maxTilt = 7,
}: InteractiveCardProps): React.ReactElement {
  const reducedMotionPreferred = useReducedMotion();
  // useReducedMotion() reads matchMedia synchronously on the client but is
  // always false during SSR (no window). Gating on `mounted` keeps the first
  // client render's DOM shape identical to the server's, so the reduced-motion
  // branch (a single plain <div>) only takes effect after hydration.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);
  const reduce = mounted && reducedMotionPreferred;

  // Normalised pointer position within the card (0..1).
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  // Raw pixel position for the spotlight center.
  const mx = useMotionValue(-9999);
  const my = useMotionValue(-9999);

  const rotateX = useSpring(useTransform(py, [0, 1], [maxTilt, -maxTilt]), {
    stiffness: 150,
    damping: 18,
  });
  const rotateY = useSpring(useTransform(px, [0, 1], [-maxTilt, maxTilt]), {
    stiffness: 150,
    damping: 18,
  });

  const spotlight = useMotionTemplate`radial-gradient(200px circle at ${mx}px ${my}px, hsl(var(--accent) / 0.16), transparent 72%)`;

  if (reduce) {
    return <div className={cn(CARD_BASE, className)}>{children}</div>;
  }

  function handleMove(e: React.PointerEvent<HTMLDivElement>): void {
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
    mx.set(e.clientX - r.left);
    my.set(e.clientY - r.top);
  }

  function handleLeave(): void {
    px.set(0.5);
    py.set(0.5);
    mx.set(-9999);
    my.set(-9999);
  }

  return (
    <motion.div
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={
        tilt
          ? { rotateX, rotateY, transformPerspective: 900 }
          : undefined
      }
      className={cn(CARD_BASE, "transition-colors", className)}
    >
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 rounded-[inherit] opacity-80"
        style={{ background: spotlight }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}
