/**
 * Motion-level roster for the storefront.
 *
 * Deliberately a small standalone copy of frontend/src/lib/motion/level.ts,
 * for the same reason src/lib/theme.ts is a copy of the frontend's theme
 * roster: the two apps share no code, and a dependency between them would
 * exist for six lines of constants.
 *
 * The storefront reads this preference but never sets it — the control lives
 * in the app's preferences drawer, and arrives here through the cookie when
 * both apps are served from one host. So there is no storage key here, only
 * the cookie.
 *
 * The block below is GENERATED from design/tokens.json, which is what keeps
 * the two copies in agreement. Edit design/tokens.json and run
 * `node design/build-tokens.mjs`; `node design/check-tokens.mjs` fails the
 * build if they drift.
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
