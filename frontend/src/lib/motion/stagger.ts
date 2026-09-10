/**
 * Stagger delays, derived from the motion singleton.
 *
 * WHY THIS EXISTS. `tier()` collapses durations under reduced motion, but a
 * stagger is a *delay*, and a literal delay is invisible to both the tokens
 * and the ESLint rule that guards them. `reveal.tsx` used to carry
 * `const STEP_MS = 60`, which meant that at motion level "off" an eight-row
 * list still waited 480ms before anything appeared — the setting made the app
 * slower, not calmer. Everything that staggers reads its step from here so
 * that cannot happen again.
 *
 * The step is a fraction of `--motion-standard` rather than its own token:
 * a stagger is a rhythm against the animation it is staggering, so tuning the
 * standard tier should move both together. The clamp keeps it inside the
 * 12-40ms band that reads as sequence rather than as a queue.
 */

import type { FunctionValue } from "animejs";

import { readMotionTokens } from "@/lib/motion/tokens";

const MIN_STEP_MS = 12;
const MAX_STEP_MS = 40;

/**
 * The longest a full reveal may take, however many items there are. A forty-row
 * table at 36ms a row would spend 1.4 seconds painting itself; past this point
 * the step compresses so the last row still lands inside half a second.
 */
const TOTAL_CAP_MS = 500;

/** Milliseconds between successive items. Zero when motion is off. */
export function staggerStep(): number {
  const { standard } = readMotionTokens();
  // The tiers collapse to 0.001ms, not 0 — anything at or below 1ms is off.
  if (standard <= 1) return 0;
  return Math.min(
    MAX_STEP_MS,
    Math.max(MIN_STEP_MS, Math.round(standard * 0.18)),
  );
}

/**
 * Delay for item `index` of `count`. Pass `count` whenever it is known so the
 * total-reveal cap can apply; without it the step is used unchanged.
 */
export function staggerDelay(index: number, count?: number): number {
  const step = staggerStep();
  if (step === 0 || index <= 0) return 0;
  if (count === undefined || count <= 1) return index * step;
  const effective = Math.min(step, TOTAL_CAP_MS / (count - 1));
  return index * effective;
}

/**
 * The function form anime.js accepts for `delay`, which is handed
 * (target, index, targets) per animated element. Preferred over a precomputed
 * array: the count is whatever the selector actually matched, so the
 * total-reveal cap applies without the call site counting anything.
 *
 *   animate(rows, { opacity: [0, 1], delay: staggered(), ...tier("standard") });
 */
export function staggered(): FunctionValue<number> {
  return (_target, index, targets) =>
    staggerDelay(
      index ?? 0,
      Array.isArray(targets) ? targets.length : undefined,
    );
}
