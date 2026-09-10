/**
 * Runtime accent-scale generation (DESIGN.md §7 "needs runtime computation").
 * Given one base hex, produce an 11-step scale for light and dark modes via
 * OKLCH interpolation: hue held constant, lightness follows a fixed ladder,
 * chroma tapers toward the extremes so tints/shades stay perceptually clean
 * for any base hue. Steps run 50 (lightest) → 950 (darkest) in both modes;
 * dark-mode mids are brighter to compensate for the black canvas
 * (DESIGN.md §1.2 note).
 */

import { clampChroma, converter, parse, wcagLuminance } from "culori";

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

// Lightness ladders (OKLCH L, 0..1). Index-aligned with ACCENT_STEPS.
// Step 600 anchors near the base action color; dark mids run brighter.
const LIGHT_L = [
  0.975, 0.945, 0.89, 0.81, 0.71, 0.62, 0.55, 0.49, 0.41, 0.34, 0.26,
];
const DARK_L = [0.93, 0.88, 0.82, 0.73, 0.66, 0.6, 0.55, 0.48, 0.4, 0.33, 0.26];

// Chroma taper relative to the base color's chroma.
const LIGHT_C = [0.15, 0.3, 0.5, 0.7, 0.9, 1, 1, 1, 0.9, 0.8, 0.65];
const DARK_C = [0.35, 0.5, 0.65, 0.85, 1, 1, 1, 1, 0.9, 0.8, 0.65];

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

/** Luminance above which a colour needs dark text rather than white. */
const FG_FLIP_LUMINANCE = 0.35;

/** White or near-black, whichever contrasts better with the given accent step. */
function fgFor(l: number, chroma: number, hue: number | undefined): string {
  const clamped = clampChroma(
    { mode: "oklch" as const, l, c: chroma, h: hue },
    "oklch",
  );
  return wcagLuminance(clamped) > FG_FLIP_LUMINANCE
    ? "30 13% 14%"
    : "0 0% 100%";
}

/**
 * On-colour for an arbitrary hex, as a ready-to-use CSS colour. Same rule and
 * same threshold the generator uses for --accent-*-fg, so a swatch's check mark
 * and a button's label on the same colour never disagree. Falls back to white
 * for an unparseable hex.
 */
export function contrastTextFor(hex: string): string {
  const parsed = parse(hex);
  if (parsed === undefined) return "#ffffff";
  return wcagLuminance(parsed) > FG_FLIP_LUMINANCE
    ? "hsl(30 13% 14%)"
    : "#ffffff";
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
  // Contrast text against whichever step each theme points --accent at:
  // both themes use step 600. Keep the indices AND their inline fallbacks in
  // sync with the --accent definitions in styles/theme/palette.css — nothing
  // type-checks this, so a mismatch only shows up as an unreadable button
  // label for a user who picked a custom accent.
  light.fg = fgFor(LIGHT_L[6] ?? 0.55, baseChroma, hue);
  dark.fg = fgFor(DARK_L[6] ?? 0.55, baseChroma, hue);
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
