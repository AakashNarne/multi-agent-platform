"use client";

/**
 * Scroll Observer helpers.
 *
 * THE ONE THING THAT MATTERS HERE. This app's shell is `h-[100dvh]` with
 * `overflow-hidden`, and it is an inner `<main>` that scrolls — the document
 * never does. anime.js's onScroll defaults to the window, so a scroll-linked
 * animation configured the default way in this app simply never fires: the
 * observer waits for a scroll on a thing that cannot scroll. Every helper below
 * resolves the scrolling container instead, walking up from the target.
 *
 * Two modes, and the distinction is worth keeping straight:
 *
 *   reveal()  PLAYS on entry. A one-shot the scroll position triggers.
 *   scrub()   is DRIVEN by scroll position. Scrolling back runs it backwards.
 *
 * Reveal is right for content arriving. Scrub is right for something that is a
 * readout of how far down the page you are.
 */

import { onScroll } from "animejs";

import { motionIsOff } from "@/lib/motion/tiers";

/**
 * Nearest ancestor that actually scrolls, or undefined for the document.
 * Checked against computed overflow rather than a class name so it keeps
 * working if the shell's markup changes.
 */
export function scrollContainerFor(el: Element): HTMLElement | undefined {
  let node: HTMLElement | null = el.parentElement;
  while (node !== null && node !== document.body) {
    const { overflowY } = getComputedStyle(node);
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      node.scrollHeight > node.clientHeight
    ) {
      return node;
    }
    node = node.parentElement;
  }
  return undefined;
}

/**
 * Play once when the target enters the viewport. `enter`/`leave` use anime's
 * threshold syntax ("bottom top", "center center", …).
 */
export function reveal(
  target: Element,
  enter = "bottom-=10% top",
): ReturnType<typeof onScroll> | undefined {
  if (motionIsOff()) return undefined;
  return onScroll({
    target,
    container: scrollContainerFor(target),
    enter,
    // Once. A band that re-animates every time it scrolls past reads as
    // twitchy rather than as alive.
    onEnter: undefined,
  });
}

/**
 * Bind an animation's progress to scroll position between two thresholds.
 * `sync` is anime's easing of the scrub itself — a small value lags the
 * animation behind the scroll, which is what stops a scrubbed sequence feeling
 * mechanically welded to the wheel.
 */
export function scrub(
  target: Element,
  enter = "bottom top",
  leave = "top bottom",
): ReturnType<typeof onScroll> | undefined {
  if (motionIsOff()) return undefined;
  return onScroll({
    target,
    container: scrollContainerFor(target),
    enter,
    leave,
    sync: 0.35,
  });
}
