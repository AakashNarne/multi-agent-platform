"use client";

/**
 * Per-route arrival transition. Keyed on pathname, so each navigation reveals
 * the new main content.
 *
 * A WIPE, NOT A FADE. Instruments do not dissolve — a panel is either showing
 * a reading or it is not. The new route is clipped from the top edge and the
 * clip opens downward, which reads as the surface being uncovered rather than
 * as a document fading up into place. The old translateY has gone with the
 * opacity ramp: sliding content is the card-dashboard idiom this direction
 * replaced.
 *
 * ENTER-ONLY, DELIBERATELY. The previous implementation ran an exit animation
 * first (`AnimatePresence mode="wait"`), which meant every navigation paid the
 * exit duration before the new route was allowed to paint. With RSC streaming
 * that reads as a hold-then-pop rather than as polish, and no JS engine can
 * animate a React unmount anyway — React removes the node before any hook
 * runs. Arriving fast and settling is both quicker and more expensive-looking.
 *
 * The pre-paint zeroing is a layout effect rather than the scope's own effect:
 * on a navigation the wrapper is already in the DOM at full opacity, so the
 * new route would paint once at 1 before the scope could drop it to 0.
 */

import * as React from "react";
import { usePathname } from "next/navigation";
import { animate, utils } from "animejs";

import { motionIsOff, tier } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { useIsomorphicLayoutEffect } from "@/lib/motion/use-isomorphic-layout-effect";

export function PageTransition({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  const pathname = usePathname();

  const { ref } = useAnimeScope<HTMLDivElement>(
    (self) => {
      if (motionIsOff()) return;
      animate(self.root as HTMLElement, {
        clipPath: ["inset(0 0 100% 0)", "inset(0 0 0% 0)"],
        ...tier("standard"),
      });
    },
    [pathname],
  );

  useIsomorphicLayoutEffect(() => {
    if (ref.current === null || motionIsOff()) return;
    utils.set(ref.current, { clipPath: "inset(0 0 100% 0)" });
  }, [pathname, ref]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
