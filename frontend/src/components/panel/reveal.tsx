"use client";

/**
 * Scroll arrival for anything below the fold.
 *
 * The shell is `overflow-hidden` and `<main>` is what scrolls, so anime's
 * default window root never fires — `lib/motion/scroll.ts` resolves the real
 * scrolling ancestor by computed overflow. That single detail is why this is a
 * component and not three lines at each call site.
 *
 * Plays once. A band that re-animates every time it passes the viewport reads
 * as twitchy rather than as alive, and on a dashboard the operator scrolls the
 * same 1200px up and down all day.
 *
 * Rises and un-blurs rather than fading: a pure opacity fade below the fold is
 * indistinguishable from a page that is still loading.
 */

import { animate } from "animejs";
import * as React from "react";

import { reveal } from "@/lib/motion/scroll";
import { motionIsOff, tier } from "@/lib/motion/tiers";
import { staggered } from "@/lib/motion/stagger";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { cn } from "@/lib/utils";

export function Reveal({
  children,
  className,
  /** Stagger direct children instead of moving the block as one piece. */
  stagger = false,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: boolean;
}): React.ReactElement {
  const { ref } = useAnimeScope<HTMLDivElement>((self) => {
    if (motionIsOff()) return;
    const root = self.root as HTMLDivElement | undefined;
    if (root === undefined) return;

    const targets: Element[] = stagger ? [...root.children] : [root];
    if (targets.length === 0) return;

    const observer = reveal(root);
    animate(targets, {
      opacity: [0, 1],
      y: [18, 0],
      filter: ["blur(5px)", "blur(0px)"],
      delay: staggered(),
      ...tier("morph"),
      ...(observer === undefined ? {} : { autoplay: observer }),
    });
  }, []);

  // `will-change` is deliberately absent: it is set on dozens of bands here and
  // a promoted layer per band costs more than the paint it saves.
  return (
    <div ref={ref} className={cn("min-w-0", className)}>
      {children}
    </div>
  );
}
