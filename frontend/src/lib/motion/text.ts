"use client";

/**
 * Text splitting, for headline choreography.
 *
 * Uses v4.5's `splitText()`. The older `text.split()` is deprecated and logs a
 * console warning on every call — worth stating because the deprecated form is
 * what most anime.js examples still show.
 *
 * TWO NON-OBVIOUS CONSTRAINTS.
 *
 * 1. Construct this INSIDE a scope's setup callback. A splitter mutates the
 *    DOM, replacing the text with per-unit spans. React StrictMode mounts every
 *    effect twice in development; a splitter the scope does not own is never
 *    reverted, so the second mount splits the already-split spans and you get
 *    nested wrappers. The scope reverts it, so construction site is the fix.
 *
 * 2. Skip it entirely when motion is collapsed. Splitting a headline into forty
 *    spans to then animate each for 0.001ms is pure cost, and it leaves a
 *    screen reader walking per-character spans for no benefit. `splitHeadline`
 *    returns null in that case and callers animate the element whole.
 */

import { splitText } from "animejs";

import { motionIsOff } from "@/lib/motion/tiers";

export interface SplitHeadline {
  /** The per-character elements, in reading order. */
  chars: HTMLElement[];
  /** The per-word elements, for a coarser stagger. */
  words: HTMLElement[];
}

/**
 * Split for animation, preserving the accessible reading of the original: the
 * split element keeps its text as an aria-label and the generated spans are
 * hidden from assistive tech, so a headline animated per character is still
 * announced as one string.
 */
export function splitHeadline(el: HTMLElement): SplitHeadline | null {
  if (motionIsOff()) return null;

  const label = el.textContent?.trim() ?? "";
  const split = splitText(el, { chars: true, words: true });

  if (label !== "") {
    el.setAttribute("aria-label", label);
    el.setAttribute("role", "text");
  }
  for (const node of el.querySelectorAll("span")) {
    node.setAttribute("aria-hidden", "true");
  }

  return {
    chars: [...(split.chars as HTMLElement[])],
    words: [...(split.words as HTMLElement[])],
  };
}
