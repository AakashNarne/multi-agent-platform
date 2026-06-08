"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";

interface RevealProps {
  children: React.ReactNode;
  /** Stagger index — multiplied into the delay. */
  index?: number;
  className?: string;
}

/**
 * Mount reveal for page sections and cards. Motivated by hierarchy: content
 * resolves top-to-bottom in sequence rather than snapping in all at once.
 * Collapses to an instant render under prefers-reduced-motion.
 */
export function Reveal({
  children,
  index = 0,
  className,
}: RevealProps): React.ReactElement {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduce ? 0 : 0.5,
        delay: reduce ? 0 : index * 0.06,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      {children}
    </motion.div>
  );
}
