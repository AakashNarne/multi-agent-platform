"use client";

/**
 * Mount reveal for page sections and cards. Motivated by hierarchy: content
 * resolves top-to-bottom in sequence rather than snapping in all at once.
 *
 * The wrapper carries `data-reveal`, which globals.css hides pre-paint via the
 * `data-anim` stamp — so SSR never paints the content at full opacity before
 * the effect drops it to zero. A client with JS disabled never gets the stamp
 * and sees everything.
 *
 * Reduced motion needs no branch here: the tiers collapse to ~0ms through the
 * motion tokens, the pre-hide rule is itself lifted under the media query, and
 * the stagger step comes from lib/motion/stagger.ts so the DELAY collapses too.
 * That last part used to be a hardcoded 60ms, which meant motion level "off"
 * still made an eight-item list wait half a second before showing anything.
 */

import type { ReactNode } from "react";
import { animate } from "animejs";

import { staggerDelay } from "@/lib/motion/stagger";
import { tier } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";

interface RevealProps {
  children: ReactNode;
  /** Stagger index — multiplied into the delay. */
  index?: number;
  /** How many siblings share this reveal, for the total-reveal cap. */
  count?: number;
  className?: string;
}

export function Reveal({
  children,
  index = 0,
  count,
  className,
}: RevealProps): React.ReactElement {
  const { ref } = useAnimeScope<HTMLDivElement>(
    (self) => {
      animate(self.root as HTMLElement, {
        opacity: [0, 1],
        translateY: [10, 0],
        delay: staggerDelay(index, count),
        ...tier("morph"),
      });
    },
    [index, count],
  );

  return (
    <div ref={ref} data-reveal className={className}>
      {children}
    </div>
  );
}
