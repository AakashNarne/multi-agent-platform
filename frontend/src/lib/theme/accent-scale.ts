/**
 * Runtime accent-scale generation (DESIGN.md §7 "needs runtime computation").
 * Given one base hex, produce an 11-step scale for light and dark modes via
 * OKLCH interpolation: hue held constant, lightness follows a fixed ladder,
 * chroma tapers toward the extremes so tints/shades stay perceptually clean
 * for any base hue. Steps run 50 (lightest) → 950 (darkest) in both modes;
 * dark-mode mids are brighter to compensate for the black canvas
 * (DESIGN.md §1.2 note).
 */

import { clampChroma, converter, parse, wcagContrast } from "culori";

export const ACCENT_STEPS = [
  50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950,
] as const;

export type AccentStep = (typeof ACCENT_STEPS)[number];

/**
 * HSL channel triplets ("210 100% 45%") keyed by step, per mode. `fg` is the
 * on-accent text color (white or near-black, picked for contrast against the
 * mode's active accent step).
 */
export interface AccentScales {
  light: Record<AccentStep | "fg", string>;
  dark: Record<AccentStep | "fg", string>;
}

// Lightness ladders (OKLCH L, 0..1). Index-aligned with ACCENT_STEPS. These
// are also the ladders baked into styles/theme/palette.css as the first-paint
// default — that file holds this generator's output for the default base
// (#2f6bff) verbatim, so a user re-picking the default is a no-op rather than
// a visible shift. Dark mids run brighter against the darker ground.
const LIGHT_L = [
  0.975, 0.945, 0.89, 0.81, 0.71, 0.62, 0.55, 0.49, 0.41, 0.34, 0.26,
];
const DARK_L = [0.93, 0.88, 0.82, 0.73, 0.66, 0.6, 0.55, 0.48, 0.4, 0.33, 0.26];

// Chroma taper relative to the base color's chroma.
const LIGHT_C = [0.15, 0.3, 0.5, 0.7, 0.9, 1, 1, 1, 0.9, 0.8, 0.65];
const DARK_C = [0.35, 0.5, 0.65, 0.85, 1, 1, 1, 1, 0.9, 0.8, 0.65];

/**
 * Index into the ladders above of the step each theme points --accent at.
 * Light 700 (#154cdf, white on it 6.71:1), dark 400 (#588cff, ink on it
 * 5.83:1). Dark deliberately does not use 500: it measures 4.51:1 against the
 * ground, close enough to the 4.5 floor that a rounding change breaks it.
 */
const ACCENT_ANCHOR = { light: 7, dark: 4 } as const;

const toOklch = converter("oklch");
const toHsl = converter("hsl");

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHex(value: string): boolean {
  return HEX_RE.test(value);
}

function tripletFor(
  l: number,
  chroma: number,
  hue: number | undefined,
): string {
  const clamped = clampChroma(
    { mode: "oklch" as const, l, c: chroma, h: hue },
    "oklch",
  );
  const hsl = toHsl(clamped);
  const h = Math.round(hsl.h ?? 0);
  const s = Math.round(Math.min(Math.max(hsl.s ?? 0, 0), 1) * 100);
  const lightness = Math.round(Math.min(Math.max(hsl.l ?? 0, 0), 1) * 100);
  return `${h} ${s}% ${lightness}%`;
}

/**
 * The two candidate on-colours. Ink is the Console ground (--bg-canvas in the
 * dark theme), not a generic near-black: a button label reads as part of the
 * app rather than as a foreign swatch.
 */
const INK = "#0f1419";
const INK_TRIPLET = "210 25% 8%";
const WHITE_TRIPLET = "0 0% 100%";

/**
 * White or ink, whichever actually measures better against the colour — a
 * comparison, not a luminance threshold. A fixed threshold gets the mid-ladder
 * steps wrong in exactly the range the accent lives in: the dark theme's
 * --accent (#588cff) sits below any sane flip point yet takes white at 3.18:1
 * and ink at 5.83:1, so the threshold would have picked the failing one.
 */
function fgFor(l: number, chroma: number, hue: number | undefined): string {
  const clamped = clampChroma(
    { mode: "oklch" as const, l, c: chroma, h: hue },
    "oklch",
  );
  return wcagContrast(clamped, "#ffffff") >= wcagContrast(clamped, INK)
    ? WHITE_TRIPLET
    : INK_TRIPLET;
}

/**
 * On-colour for an arbitrary hex, as a ready-to-use CSS colour. Same comparison
 * the generator uses for --accent-*-fg, so a swatch's check mark and a button's
 * label on the same colour never disagree. Falls back to white for an
 * unparseable hex.
 */
export function contrastTextFor(hex: string): string {
  const parsed = parse(hex);
  if (parsed === undefined) return "#ffffff";
  return wcagContrast(parsed, "#ffffff") >= wcagContrast(parsed, INK)
    ? "#ffffff"
    : `hsl(${INK_TRIPLET})`;
}

/** Returns null when the hex can't be parsed. */
export function generateAccentScales(baseHex: string): AccentScales | null {
  if (!isValidHex(baseHex)) return null;
  const parsed = parse(baseHex);
  if (parsed === undefined) return null;
  const base = toOklch(parsed);
  const baseChroma = base.c ?? 0;
  const hue = base.h;

  const light = {} as Record<AccentStep | "fg", string>;
  const dark = {} as Record<AccentStep | "fg", string>;
  ACCENT_STEPS.forEach((step, i) => {
    light[step] = tripletFor(
      LIGHT_L[i] ?? 0.5,
      baseChroma * (LIGHT_C[i] ?? 1),
      hue,
    );
    dark[step] = tripletFor(
      DARK_L[i] ?? 0.5,
      baseChroma * (DARK_C[i] ?? 1),
      hue,
    );
  });
  // Contrast text against whichever step each theme points --accent at. The
  // two themes anchor at DIFFERENT steps — light at 700, dark at 400 — because
  // each is chosen for contrast against its own ground, so there is no single
  // index to share. Keep these indices AND their inline fallbacks in sync with
  // the --accent definitions in styles/theme/palette.css: nothing type-checks
  // this, so a mismatch only shows up as an unreadable button label for a user
  // who picked a custom accent.
  light.fg = fgFor(LIGHT_L[ACCENT_ANCHOR.light] ?? 0.49, baseChroma, hue);
  dark.fg = fgFor(DARK_L[ACCENT_ANCHOR.dark] ?? 0.66, baseChroma, hue);
  return { light, dark };
}

/** Write both mode scales onto :root. Mode flipping happens in CSS. */
export function applyAccentScales(scales: AccentScales): void {
  const root = document.documentElement;
  for (const step of [...ACCENT_STEPS, "fg" as const]) {
    root.style.setProperty(`--accent-light-${step}`, scales.light[step]);
    root.style.setProperty(`--accent-dark-${step}`, scales.dark[step]);
  }
}

/** Remove runtime overrides so the stylesheet defaults (cobalt) apply again. */
export function clearAccentScales(): void {
  const root = document.documentElement;
  for (const step of [...ACCENT_STEPS, "fg" as const]) {
    root.style.removeProperty(`--accent-light-${step}`);
    root.style.removeProperty(`--accent-dark-${step}`);
  }
}
