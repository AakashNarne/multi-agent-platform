/**
 * Reads the motion singleton (styles/theme/motion.css) out of CSS at runtime.
 *
 * THEME.md's rule is "referenced, never duplicated": a component that states
 * its own duration or bezier is a bug, because a later tuning pass cannot find
 * it. CSS transitions get that for free via var(); JS-driven animation does
 * not, so this module is the bridge — anime.js reads the same custom
 * properties the stylesheet declares, and there is still exactly one place to
 * retune.
 *
 * It is also how reduced motion works. motion.css zeroes the three tier
 * properties under @media (prefers-reduced-motion: reduce); because every JS
 * animation resolves its duration through here, they all collapse together.
 * No component branches on useReducedMotion().
 *
 * getComputedStyle forces a style recalculation, so the result is memoised and
 * invalidated only when something could actually have changed it.
 */

import { cubicBezier } from "animejs";

export type Ease = ReturnType<typeof cubicBezier>;

export interface MotionTokens {
  /** Tier durations, in milliseconds. */
  fast: number;
  standard: number;
  morph: number;
  /** The signature curve, and the vocabulary THEME.md ratified. */
  easeMorph: Ease;
  easeStandard: Ease;
  easeAppleWeb: Ease;
  easeOut: Ease;
  easeJarvis: Ease;
  /**
   * The ambient group, in milliseconds. Nobody triggers these — they are the
   * surface being alive while idle — so they sit an order of magnitude above
   * the tiers and are ZEROED rather than scaled when the user asks for less
   * motion. A zero here means "do not run this at all"; callers must check,
   * because a JS loop given 0ms would spin instead of stopping.
   */
  ambientDrift: number;
  ambientSweep: number;
  ambientBreathe: number;
}

/**
 * Used before hydration and in any non-DOM context (tests, SSR). These mirror
 * motion.css; if they drift the only cost is a wrong first frame, but keep
 * them in step anyway.
 */
const FALLBACK = {
  fast: 120,
  standard: 200,
  morph: 380,
  morphCurve: [0.32, 0.94, 0.28, 1] as const,
  standardCurve: [0.4, 0, 0.6, 1] as const,
  appleWebCurve: [0.28, 0.11, 0.32, 1] as const,
  outCurve: [0.25, 0.1, 0.25, 1] as const,
  jarvisCurve: [0.2, 0.7, 0.2, 1] as const,
  ambientDrift: 22000,
  ambientSweep: 14000,
  ambientBreathe: 6000,
};

const BEZIER =
  /cubic-bezier\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)/;

/** "120ms" | "0.12s" | "" → milliseconds. */
function parseDuration(raw: string, fallback: number): number {
  const value = raw.trim();
  if (value === "") return fallback;
  const seconds = value.endsWith("ms") ? 1 : value.endsWith("s") ? 1000 : 0;
  if (seconds === 0) return fallback;
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n * seconds : fallback;
}

function parseEase(
  raw: string,
  fallback: readonly [number, number, number, number],
): Ease {
  const match = BEZIER.exec(raw);
  if (match === null) return cubicBezier(...fallback);
  const [a, b, c, d] = match.slice(1, 5).map(Number);
  return [a, b, c, d].every(Number.isFinite)
    ? cubicBezier(a, b, c, d)
    : cubicBezier(...fallback);
}

function read(): MotionTokens {
  if (typeof window === "undefined") {
    return {
      fast: FALLBACK.fast,
      standard: FALLBACK.standard,
      morph: FALLBACK.morph,
      easeMorph: cubicBezier(...FALLBACK.morphCurve),
      easeStandard: cubicBezier(...FALLBACK.standardCurve),
      easeAppleWeb: cubicBezier(...FALLBACK.appleWebCurve),
      easeOut: cubicBezier(...FALLBACK.outCurve),
      easeJarvis: cubicBezier(...FALLBACK.jarvisCurve),
      ambientDrift: FALLBACK.ambientDrift,
      ambientSweep: FALLBACK.ambientSweep,
      ambientBreathe: FALLBACK.ambientBreathe,
    };
  }

  const style = getComputedStyle(document.documentElement);
  const prop = (name: string): string => style.getPropertyValue(name);

  return {
    fast: parseDuration(prop("--motion-fast"), FALLBACK.fast),
    standard: parseDuration(prop("--motion-standard"), FALLBACK.standard),
    morph: parseDuration(prop("--motion-morph"), FALLBACK.morph),
    easeMorph: parseEase(prop("--ease-morph"), FALLBACK.morphCurve),
    easeStandard: parseEase(prop("--ease-standard"), FALLBACK.standardCurve),
    easeAppleWeb: parseEase(prop("--ease-apple-web"), FALLBACK.appleWebCurve),
    easeOut: parseEase(prop("--ease-out"), FALLBACK.outCurve),
    easeJarvis: parseEase(prop("--ease-jarvis"), FALLBACK.jarvisCurve),
    ambientDrift: parseDuration(prop("--ambient-drift"), FALLBACK.ambientDrift),
    ambientSweep: parseDuration(prop("--ambient-sweep"), FALLBACK.ambientSweep),
    ambientBreathe: parseDuration(
      prop("--ambient-breathe"),
      FALLBACK.ambientBreathe,
    ),
  };
}

let cache: MotionTokens | null = null;
let watching = false;

/**
 * Invalidate on the things that can change a resolved motion property: the
 * reduced-motion preference, the user's own motion level (data-motion), and a
 * theme swap (motion.css is theme-independent today, but a future theme could
 * redefine a tier and this guard costs nothing).
 */
function watch(): void {
  if (watching || typeof window === "undefined") return;
  watching = true;

  const invalidate = (): void => {
    cache = null;
  };

  window
    .matchMedia("(prefers-reduced-motion: reduce)")
    .addEventListener("change", invalidate);
  new MutationObserver(invalidate).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-motion"],
  });
}

/** Memoised. Safe to call per animation. */
export function readMotionTokens(): MotionTokens {
  watch();
  if (cache === null) cache = read();
  return cache;
}

/** Escape hatch for tests and for the preferences drawer's motion control. */
export function invalidateMotionTokens(): void {
  cache = null;
}
