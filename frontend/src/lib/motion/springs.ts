/**
 * The named spring vocabulary.
 *
 * A spring is not a tier. A tier says "take 380ms"; a spring says "behave like
 * a mass on a spring and stop when you stop", and its duration falls out of the
 * physics. That difference is the whole reason to have both: a spring is right
 * where something is being *released* — a dragged node let go, a panel snapping
 * open, a counter landing on its value — because the overshoot carries the
 * sense that the object has weight. A tier is right everywhere else.
 *
 *   settle  the default. A considered landing, a little overshoot.
 *   snap    stiff and quick. Controls that should feel positive, not soft.
 *   carry   heavy and loose. Something large being moved, with follow-through.
 *
 * Spread it in place of a tier:
 *
 *   animate(el, { y: [24, 0], ...springTier("settle") });
 *
 * REDUCED MOTION. A spring has no duration to collapse — zeroing its stiffness
 * would not make it instant, it would make it wrong — so when the tiers have
 * been collapsed this returns a plain tier instead. The substitution happens
 * here, once, rather than at every call site.
 */

import { spring } from "animejs";

import { tier, motionIsOff } from "@/lib/motion/tiers";
import { readMotionTokens, type SpringName } from "@/lib/motion/tokens";

export type { SpringName };

/** Params to spread into an animate()/timeline call. */
export function springTier(name: SpringName): Record<string, unknown> {
  if (motionIsOff()) return { ...tier("standard") };
  return { ease: spring(readMotionTokens().springs[name]) };
}

/**
 * The raw spring, for the APIs that take one directly rather than as an ease —
 * createDraggable's releaseEase is the one that matters. Falls back to null
 * when motion is collapsed, which those APIs read as "no spring".
 */
export function springFor(name: SpringName): ReturnType<typeof spring> | null {
  if (motionIsOff()) return null;
  return spring(readMotionTokens().springs[name]);
}
