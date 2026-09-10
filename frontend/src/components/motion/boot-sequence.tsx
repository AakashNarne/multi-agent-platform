"use client";

/**
 * The chrome coming up, once per page load.
 *
 * This is the app's one orchestrated moment: the status rail wipes in from the
 * left, the navigation glyphs drop down the rail in sequence, and the command
 * bar wipes in from the right — about 900ms of wall clock assembled entirely
 * from `fast` and `standard` tier steps, with no single slow animation
 * anywhere. That distinction matters: a 900ms fade feels sluggish on the
 * second visit, a 900ms sequence of 120ms events reads as a machine starting.
 *
 * It wraps the shell rather than living inside each chrome component so the
 * ORDER is stated in one place. A rail that animated itself would have no way
 * to know it should wait for the one above it.
 *
 * `<main>` is deliberately untouched — page-transition.tsx already wipes the
 * work area on every navigation, first paint included, and two animations
 * driving one element's clip-path leave it half-drawn.
 */

import * as React from "react";
import { utils } from "animejs";

import { bootSequence, WIPE } from "@/lib/motion/sequences";
import { motionIsOff } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { useIsomorphicLayoutEffect } from "@/lib/motion/use-isomorphic-layout-effect";

const STATUS_RAIL = '[data-boot="status-rail"]';
const COMMAND_BAR = '[data-boot="command-bar"]';
/** Already on the nav list items for the active-marker measurement. */
const RAIL_ITEMS = "[data-nav-item]";

export function BootSequence({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  const { ref } = useAnimeScope<HTMLDivElement>((self) => {
    const root = self.root as HTMLElement | null;
    if (root === null || motionIsOff()) return;

    const statusRail = root.querySelectorAll(STATUS_RAIL);
    const railItems = root.querySelectorAll(RAIL_ITEMS);
    const commandBar = root.querySelectorAll(COMMAND_BAR);
    if (statusRail.length === 0) return;

    bootSequence({
      statusRail: Array.from(statusRail),
      railItems: Array.from(railItems),
      commandBar: Array.from(commandBar),
    });
  }, []);

  // The from-states have to be on the elements before the browser paints, or
  // the chrome flashes fully drawn and then wipes itself in.
  useIsomorphicLayoutEffect(() => {
    const root = ref.current;
    if (root === null || motionIsOff()) return;
    utils.set(Array.from(root.querySelectorAll(STATUS_RAIL)), {
      clipPath: WIPE.fromLeft,
    });
    utils.set(Array.from(root.querySelectorAll(COMMAND_BAR)), {
      clipPath: WIPE.fromRight,
    });
    utils.set(Array.from(root.querySelectorAll(RAIL_ITEMS)), { opacity: 0 });
  }, [ref]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
