/**
 * The call-site vocabulary for motion.
 *
 * Every animation picks one of three named tiers instead of inventing a
 * duration:
 *
 *   fast      feedback acknowledgement — a press, a check, a copy
 *   standard  everyday UI — hovers, colour and opacity changes
 *   morph     signature transitions — surfaces opening and closing
 *
 * Spread it into the params:
 *
 *   animate(el, { opacity: [0, 1], ...tier("morph") });
 *
 * An ESLint rule bans literal `duration` numbers and literal `ease` strings
 * inside animate()/createTimeline() calls, so this is the only way in. Values
 * come from app/globals.css via lib/motion/tokens.ts, which means
 * reduced motion collapses every tier at once.
 */

import { readMotionTokens, type Ease } from "@/lib/motion/tokens";

export type TierName = "fast" | "standard" | "morph";

export interface TierParams {
  duration: number;
  ease: Ease;
}

export function tier(name: TierName): TierParams {
  const tokens = readMotionTokens();
  return { duration: tokens[name], ease: tokens.easeMorph };
}

/**
 * A tier with a non-signature curve, for the few places the existing
 * Apple/usejarvis vocabulary is the right answer — a long opacity settle, a
 * state pulse. Prefer plain `tier()`.
 */
export function tierWith(
  name: TierName,
  ease: "morph" | "standard" | "appleWeb" | "out" | "jarvis",
): TierParams {
  const tokens = readMotionTokens();
  const eases: Record<typeof ease, Ease> = {
    morph: tokens.easeMorph,
    standard: tokens.easeStandard,
    appleWeb: tokens.easeAppleWeb,
    out: tokens.easeOut,
    jarvis: tokens.easeJarvis,
  };
  return { duration: tokens[name], ease: eases[ease] };
}

/**
 * True when the tiers have been collapsed — either by the OS preference or by
 * the user's own motion setting. Use it to skip work that is pointless at zero
 * duration (splitting a heading into per-character spans, building a drawable
 * path), not to branch on durations, which already handle themselves.
 */
export function motionIsOff(): boolean {
  return readMotionTokens().standard <= 1;
}
