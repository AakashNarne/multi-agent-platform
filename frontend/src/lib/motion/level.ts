/**
 * The user's own motion control: full, reduced, or off.
 *
 * It works the same way reduced motion does — by changing what `--motion-*`
 * resolves to on the document element, not by branching in any component. A
 * `data-motion` attribute on :root selects the override block in
 * styles/theme/motion.css, so CSS transitions and anime.js animations collapse
 * together through one mechanism. Nothing here knows about either.
 *
 * It can only ever make motion quieter. "reduced" is nested inside
 * (prefers-reduced-motion: no-preference) in the stylesheet, so a stale stored
 * preference can never talk an OS that asked for calm back up to half speed.
 *
 * Mirrored to a cookie for the same reason the theme is: when both apps are on
 * one host, a choice made in the app carries to the storefront.
 */

/*
 * The block below is GENERATED from design/tokens.json, which is what keeps
 * this file and the storefront's copy in agreement — the level travels between
 * the two apps in a cookie. Edit design/tokens.json and run
 * `node design/build-tokens.mjs`.
 */
// @tokens:begin motion-roster
export const MOTION_LEVELS = ["full", "reduced", "off"] as const;

export type MotionLevel = (typeof MOTION_LEVELS)[number];

export const DEFAULT_MOTION_LEVEL: MotionLevel = "full";

export const MOTION_COOKIE_KEY = "map_motion";

/** One year, in seconds. */
export const MOTION_COOKIE_MAX_AGE = 31536000;

/** The attribute styles/theme/motion.css selects on. */
export const MOTION_ATTRIBUTE = "data-motion";
// @tokens:end motion-roster

/** This origin's own storage. Not shared: only this app has the control. */
export const MOTION_STORAGE_KEY = "map:motion";

export const MOTION_LABELS: Record<MotionLevel, string> = {
  full: "Full",
  reduced: "Reduced",
  off: "Off",
};

export const MOTION_HINTS: Record<MotionLevel, string> = {
  full: "Everything moves as designed.",
  reduced:
    "Half-speed transitions. Ignored if your system already asks for less.",
  off: "No animation anywhere.",
};

export function isMotionLevel(value: unknown): value is MotionLevel {
  return (
    typeof value === "string" &&
    (MOTION_LEVELS as readonly string[]).includes(value)
  );
}

/**
 * Stamp the level onto the document. "full" removes the attribute rather than
 * setting it, so the default state is the absence of an override.
 */
export function applyMotionLevel(level: MotionLevel): void {
  const root = document.documentElement;
  if (level === DEFAULT_MOTION_LEVEL) {
    root.removeAttribute(MOTION_ATTRIBUTE);
  } else {
    root.setAttribute(MOTION_ATTRIBUTE, level);
  }
}
