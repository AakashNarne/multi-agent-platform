/**
 * Global anime.js engine configuration, applied once per document.
 *
 * Setting engine.defaults from the motion tokens means any animate() call that
 * omits duration/ease inherits the tier vocabulary rather than anime's own
 * 1000ms/outQuad defaults. That is what makes an omitted parameter correct
 * instead of accidental.
 *
 * Mounted by components/motion/motion-root.tsx.
 */

import { engine } from "animejs";

import { readMotionTokens, invalidateMotionTokens } from "@/lib/motion/tokens";

export function installMotionDefaults(): void {
  const tokens = readMotionTokens();

  engine.defaults.duration = tokens.standard;
  engine.defaults.ease = tokens.easeMorph;

  // A backgrounded tab should not burn frames, and a long timeline should not
  // race to catch up when the tab is restored.
  engine.pauseOnDocumentHidden = true;
}

/**
 * Re-read the tokens and re-apply the defaults. Called when something changes
 * the motion properties out from under us: the OS reduced-motion preference,
 * or the user's own motion-level control.
 */
export function refreshMotionDefaults(): void {
  invalidateMotionTokens();
  installMotionDefaults();
}
