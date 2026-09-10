"use client";

/**
 * Staggered scroll reveal.
 *
 * Wrap a group and mark the children that should arrive one after another with
 * `data-reveal`. globals.css already hides those children pre-paint (via the
 * `data-anim` stamp), so there is no flash of fully-rendered content before the
 * effect runs, and a client with JS disabled never hides them at all.
 *
 * Kept deliberately small and `"use client"` at the leaf, so wrapping a section
 * of the storefront does not pull the section itself out of the server tree.
 */

import type { ReactNode } from "react";
import { animate, onScroll, stagger } from "animejs";

import { tier } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Milliseconds between successive `[data-reveal]` descendants. */
  stepMs?: number;
  /** Vertical travel, in pixels, that each child covers on the way in. */
  travel?: number;
}

export function Reveal({
  children,
  className,
  stepMs = 70,
  travel = 14,
}: RevealProps): React.ReactElement {
  const { ref } = useAnimeScope<HTMLDivElement>(
    (self) => {
      const root = self.root as HTMLElement;
      const items = root.querySelectorAll<HTMLElement>("[data-reveal]");
      if (items.length === 0) return;

      animate(items, {
        opacity: [0, 1],
        translateY: [travel, 0],
        delay: stagger(stepMs),
        ...tier("morph"),
        // onScroll rather than an IntersectionObserver: same behaviour without
        // `sync`, one scroll vocabulary across the app, and the observer is a
        // Revertible the scope tears down for us.
        autoplay: onScroll({
          enter: { target: "top", container: "bottom-=80" },
          repeat: false,
        }),
      });
    },
    [stepMs, travel],
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
