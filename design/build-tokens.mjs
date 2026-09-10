#!/usr/bin/env node
/**
 * build-tokens.mjs — emits the parts of the two apps that must agree.
 *
 * The storefront and the in-product frontend deliberately share no code
 * (CLAUDE.md), which leaves a handful of constants duplicated by hand: the
 * theme roster, the map_theme cookie key, and the storefront's eight colour
 * roles mirroring the frontend's semantic tokens. Those duplicates fail
 * SILENTLY when they drift — both pre-paint scripts validate against their own
 * copy of THEME_NAMES and fall back to their own default, so a half-shipped
 * rename just quietly stops the cross-app handoff working.
 *
 * Rather than introduce a build-order dependency between two apps that are
 * supposed to be independent (a pnpm workspace would also break the
 * storefront's Vercel deploy, which uses storefront/ as its project root),
 * this generator writes plain committed files that each app builds without any
 * knowledge of the other. `check-tokens.mjs` is the enforcement.
 *
 * REGION MODEL. The generator does not own whole files — it owns marked
 * regions inside them:
 *
 *     // @tokens:begin <region>      (or the CSS comment form)
 *     ...generated...
 *     // @tokens:end <region>
 *
 * Everything outside the markers is hand-authored and preserved. That matters
 * because palette.css carries 236 lines of prose recording measured contrast
 * ratios and why each value was chosen; regenerating it wholesale would throw
 * that away. Registering a new region is a two-step change: add the marker
 * pair to the target file, add an entry to REGIONS below.
 *
 * Usage:
 *   node design/build-tokens.mjs            write
 *   node design/build-tokens.mjs --check    exit 1 on drift, write nothing
 */

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");

const T = JSON.parse(readFileSync(join(HERE, "tokens.json"), "utf8"));

/* -------------------------------------------------------------------------- */
/* helpers                                                                     */
/* -------------------------------------------------------------------------- */

/** A TS object key only needs quoting when it is not a plain identifier. */
const tsKey = (k) => (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : JSON.stringify(k));

const themeNamesLiteral = () => T.themes.names.map((n) => JSON.stringify(n)).join(", ");

/** `--name: value; /* note *​/` lines for one theme's storefront palette. */
function paletteDecls(themeKey, indent) {
  const entries = Object.entries(T.storefrontPalette[themeKey]);
  return entries
    .map(([name, spec]) => {
      const note = spec.note ? ` /* ${spec.note} */` : "";
      return `${indent}--${name}: ${spec.value};${note}`;
    })
    .join("\n");
}

/* -------------------------------------------------------------------------- */
/* regions                                                                     */
/* -------------------------------------------------------------------------- */

const REGIONS = [
  /* ---------------------------------------------------------------- roster */
  {
    file: "frontend/src/lib/theme/themes.ts",
    name: "roster",
    comment: "line",
    render: () => {
      const labels = T.themes.names
        .map((n) => `  ${tsKey(n)}: ${JSON.stringify(T.themes.labels[n])},`)
        .join("\n");
      return [
        `export const THEME_NAMES = [${themeNamesLiteral()}] as const;`,
        ``,
        `export type ThemeName = (typeof THEME_NAMES)[number];`,
        ``,
        `export const DEFAULT_THEME: ThemeName = ${JSON.stringify(T.themes.default)};`,
        ``,
        `export const THEME_COOKIE_KEY = ${JSON.stringify(T.cookie.key)};`,
        ``,
        `/** One year, in seconds. */`,
        `export const THEME_COOKIE_MAX_AGE = ${T.cookie.maxAgeSeconds};`,
        ``,
        `/** Human labels for the theme pickers. */`,
        `export const THEME_LABELS: Record<ThemeName, string> = {`,
        labels,
        `};`,
      ].join("\n");
    },
  },
  {
    file: "storefront/src/lib/theme.ts",
    name: "roster",
    comment: "line",
    render: () =>
      [
        `export const THEME_NAMES = [${themeNamesLiteral()}] as const;`,
        ``,
        `export type ThemeName = (typeof THEME_NAMES)[number];`,
        ``,
        `export const DEFAULT_THEME: ThemeName = ${JSON.stringify(T.themes.default)};`,
        ``,
        `export const THEME_COOKIE_KEY = ${JSON.stringify(T.cookie.key)};`,
        ``,
        `export const THEME_COOKIE_MAX_AGE = ${T.cookie.maxAgeSeconds};`,
      ].join("\n"),
  },

  /* ---------------------------------------------------------------- motion */
  {
    file: "frontend/src/styles/theme/motion.css",
    name: "motion",
    comment: "block",
    render: () => motionDecls("  "),
  },
  {
    file: "frontend/src/styles/theme/motion.css",
    name: "motion-reduced",
    comment: "block",
    render: () => motionReduced("", "  "),
  },
  {
    file: "frontend/src/styles/theme/motion.css",
    name: "motion-level",
    comment: "block",
    render: () => motionLevel("", "  "),
  },
  {
    file: "frontend/src/lib/motion/level.ts",
    name: "motion-roster",
    comment: "line",
    render: () => motionRoster(),
  },
  {
    file: "storefront/src/lib/motion-level.ts",
    name: "motion-roster",
    comment: "line",
    render: () => motionRoster(),
  },
  {
    file: "storefront/src/app/globals.css",
    name: "motion",
    comment: "block",
    render: () => motionDecls("    "),
  },
  {
    file: "storefront/src/app/globals.css",
    name: "motion-reduced",
    comment: "block",
    render: () => motionReduced("  ", "    "),
  },
  {
    file: "storefront/src/app/globals.css",
    name: "motion-level",
    comment: "block",
    render: () => motionLevel("  ", "    "),
  },

  /* -------------------------------------------------------------- geometry */
  {
    file: "frontend/src/styles/theme/elevation.css",
    name: "geometry",
    comment: "block",
    render: () => geometryDecls("  "),
  },
  {
    file: "storefront/src/app/globals.css",
    name: "geometry",
    comment: "block",
    render: () => geometryDecls("    "),
  },

  /* ------------------------------------------------------------ typography */
  {
    file: "frontend/src/styles/theme/typography.css",
    name: "typography",
    comment: "block",
    render: () => typographyDecls("  "),
  },

  /* --------------------------------------------------------------- palette */
  {
    file: "storefront/src/app/globals.css",
    name: "palette",
    comment: "block",
    render: () => {
      const fallback = T.themes.default;
      const blocks = T.themes.names.map((name) => {
        const selector =
          name === fallback
            ? `  :root,\n  :root[data-theme=${JSON.stringify(name)}] {`
            : `  :root[data-theme=${JSON.stringify(name)}] {`;
        const scheme = name === "dark" ? "dark" : "light";
        return [
          selector,
          `    color-scheme: ${scheme};`,
          paletteDecls(name, "    "),
          `  }`,
        ].join("\n");
      });
      return blocks.join("\n\n");
    },
  },
];

/**
 * The motion singleton's declarations, shared verbatim by both apps. Emitted
 * bare — the enclosing `:root { }` is hand-authored, so this region only ever
 * owns property lines and can never unbalance a brace.
 */
function motionDecls(i) {
  const group = (prefix, obj) =>
    Object.entries(obj)
      .filter(([k]) => !k.startsWith("$"))
      .map(([k, v]) => `${i}--${prefix}-${k}: ${v};`)
      .join("\n");

  return [
    `${i}/* Tiers — pick one of these four, never invent a duration. The fourth,`,
    `${i}   "signature", is gated: see tokens.json \u00a7motion for the handful of`,
    `${i}   moments it exists for. Everything else takes one of the first three. */`,
    group("motion", T.motion.tiers),
    ``,
    `${i}/* Springs. Bare numbers, because lib/motion/springs.ts feeds them to`,
    `${i}   anime.js's spring(), which wants the parameters rather than a curve.`,
    `${i}   A spring has no duration to collapse, so reduced motion is handled`,
    `${i}   there by substituting a tier — not here by zeroing. */`,
    springDecls(i),
    ``,
    `${i}/* Ambient — idle-surface motion, outside the tier ladder (tokens.json`,
    `${i}   \u00a7motion.ambient explains why it is neither capped nor scaled). */`,
    group("ambient", T.motion.ambient),
    ``,
    `${i}/* Signature curve, then the Apple/usejarvis vocabulary THEME.md ratified. */`,
    group("ease", T.motion.eases),
    group("duration", T.motion.durations),
  ].join("\n");
}

/**
 * Spring parameters, one triple per named character.
 *
 * Numbers, not curves: anime.js builds the easing from stiffness/damping/mass
 * at call time, so there is nothing to express as a cubic-bezier. They live in
 * the token layer for the same reason durations do — a stiffness invented at a
 * call site cannot be found by a later tuning pass.
 */
function springDecls(i) {
  return Object.entries(T.motion.springs)
    .filter(([k]) => !k.startsWith("$"))
    .flatMap(([name, spec]) => [
      `${i}--spring-${name}-stiffness: ${spec.stiffness};`,
      `${i}--spring-${name}-damping: ${spec.damping};`,
      `${i}--spring-${name}-mass: ${spec.mass};`,
    ])
    .join("\n");
}

/**
 * Geometry, shared verbatim by both apps.
 *
 * Corner radius is not a colour, so unlike the palette this is one block for
 * every theme rather than one per theme. It lives here because it is the value
 * that silently drifted: the frontend shipped 6px corners while the storefront
 * hardcoded square ones, and neither build had any way to notice.
 */
/**
 * The frontend's type scale, one custom-property triple per step.
 *
 * Emitted as custom properties rather than straight into tailwind.config.ts
 * for the same reason the colours are: the config references the tokens
 * (`fontSize: { display: ["var(--text-display)", { ... }] }`), so a scale
 * change is a token change and nothing has to re-derive it.
 */
function typographyDecls(i) {
  return Object.entries(T.typography.scale)
    .flatMap(([name, spec]) => [
      `${i}/* ${spec.note} */`,
      `${i}--text-${name}: ${spec.size};`,
      `${i}--leading-${name}: ${spec.lineHeight};`,
      `${i}--tracking-${name}: ${spec.tracking};`,
    ])
    .join("\n");
}

function geometryDecls(i) {
  return [
    `${i}/* Four radii, one per kind of thing. A mark is a status square or a badge,`,
    `${i}   a control is pressed or typed into, a surface floats above the page, and`,
    `${i}   a data grid stays square because rounding one is the clearest tell of a`,
    `${i}   generic dashboard template. */`,
    `${i}--radius-mark: ${T.geometry.radius.mark};`,
    `${i}--radius-control: ${T.geometry.radius.control};`,
    `${i}--radius-surface: ${T.geometry.radius.surface};`,
    `${i}--radius-grid: ${T.geometry.radius.grid};`,
    `${i}/* Alias kept so third-party components that read --radius still work. */`,
    `${i}--radius: var(--radius-control);`,
    `${i}--hairline: ${T.geometry.hairline};`,
  ].join("\n");
}

/**
 * Reduced motion, handled at the token layer rather than with a
 * useReducedMotion() branch in every animated component: lib/motion/tokens.ts
 * reads these same custom properties, so zeroing them collapses JS-driven
 * animation and CSS transitions through one mechanism.
 *
 * @param outer indentation of the @media rule itself
 * @param inner indentation of the declarations inside it
 */
/** `--motion-*: 0.001ms` for every tier. */
function tierZeros() {
  return Object.keys(T.motion.tiers).map(
    (k) => `--motion-${k}: ${T.motion.reducedTier};`,
  );
}

/**
 * `--ambient-*: 0s` for every ambient property. Zero stops a CSS animation
 * outright; the tiers' 0.001ms would instead run it thousands of times a
 * second.
 */
function ambientZeros() {
  return Object.keys(T.motion.ambient)
    .filter((k) => !k.startsWith("$"))
    .map((k) => `--ambient-${k}: 0s;`);
}

function motionReduced(outer, inner) {
  const decls = [...tierZeros(), ...ambientZeros()].join(" ");
  return [
    `${outer}@media (prefers-reduced-motion: reduce) {`,
    `${inner}:root { ${decls} }`,
    `${outer}}`,
  ].join("\n");
}

/**
 * The user's own motion control, stamped onto :root as data-motion by the
 * pre-paint script in each app's layout.
 *
 * It can only ever move in one direction — quieter. "off" applies
 * unconditionally, but "reduced" is nested inside
 * (prefers-reduced-motion: no-preference), so a user whose OS already asked
 * for reduced motion cannot be talked back up to half-speed by a stale stored
 * preference. There is deliberately no rule for "full": that is the absence of
 * an override, which leaves the OS media query above in charge.
 *
 * @param outer indentation of the rules themselves
 * @param inner indentation of the declarations inside the media rule
 */
function motionLevel(outer, inner) {
  const scaled = [
    ...Object.entries(T.motion.tiers).map(([k, v]) => {
      const ms = Number.parseFloat(v) * T.motion.reducedScale;
      return `--motion-${k}: ${ms}ms;`;
    }),
    // Not halved: a faster drift is more motion, not less.
    ...ambientZeros(),
  ].join(" ");
  const zeroed = [...tierZeros(), ...ambientZeros()].join(" ");

  return [
    `${outer}@media (prefers-reduced-motion: no-preference) {`,
    `${inner}:root[data-motion="reduced"] { ${scaled} }`,
    `${outer}}`,
    ``,
    `${outer}:root[data-motion="off"] { ${zeroed} }`,
  ].join("\n");
}

/**
 * The motion-level roster, shared by both apps for the same reason the theme
 * roster is: the level travels between them in a cookie, so the two copies
 * have to agree on the value names, the cookie key and the attribute or the
 * handoff silently stops working.
 */
function motionRoster() {
  const R = T.motion.roster;
  const levels = R.levels.map((l) => JSON.stringify(l)).join(", ");
  return [
    `export const MOTION_LEVELS = [${levels}] as const;`,
    ``,
    `export type MotionLevel = (typeof MOTION_LEVELS)[number];`,
    ``,
    `export const DEFAULT_MOTION_LEVEL: MotionLevel = ${JSON.stringify(R.default)};`,
    ``,
    `export const MOTION_COOKIE_KEY = ${JSON.stringify(R.cookieKey)};`,
    ``,
    `/** One year, in seconds. */`,
    `export const MOTION_COOKIE_MAX_AGE = ${R.cookieMaxAge};`,
    ``,
    `/** The attribute styles/theme/motion.css selects on. */`,
    `export const MOTION_ATTRIBUTE = ${JSON.stringify(R.attribute)};`,
  ].join("\n");
}

/* -------------------------------------------------------------------------- */
/* region splice                                                               */
/* -------------------------------------------------------------------------- */

function markers(kind, name) {
  return kind === "line"
    ? [`// @tokens:begin ${name}`, `// @tokens:end ${name}`]
    : [`/* @tokens:begin ${name} */`, `/* @tokens:end ${name} */`];
}

function splice(source, kind, name, body, where) {
  const [open, close] = markers(kind, name);
  const a = source.indexOf(open);
  const b = source.indexOf(close);
  if (a === -1 || b === -1) {
    throw new Error(
      `${where}: missing "${open}" / "${close}". Add the marker pair around the block this region owns.`,
    );
  }
  if (b < a) throw new Error(`${where}: "${close}" appears before "${open}".`);
  const head = source.slice(0, a + open.length);
  const tail = source.slice(b);
  return `${head}\n${body}\n${tail}`;
}

/* -------------------------------------------------------------------------- */
/* main                                                                        */
/* -------------------------------------------------------------------------- */

const checkOnly = process.argv.includes("--check");

// Several regions share a file, so accumulate per file before writing once.
const pending = new Map();
for (const region of REGIONS) {
  const abs = join(ROOT, region.file);
  const current = pending.get(abs) ?? readFileSync(abs, "utf8");
  pending.set(
    abs,
    splice(current, region.comment, region.name, region.render(), `${region.file}#${region.name}`),
  );
}

let drifted = 0;
for (const [abs, next] of pending) {
  const prev = readFileSync(abs, "utf8");
  const rel = relative(ROOT, abs);
  if (prev === next) continue;
  drifted += 1;
  if (checkOnly) {
    console.error(`drift: ${rel}`);
  } else {
    writeFileSync(abs, next);
    console.log(`wrote: ${rel}`);
  }
}

if (checkOnly) {
  if (drifted > 0) {
    console.error(
      `\n${drifted} generated region(s) do not match design/tokens.json.\n` +
        `Run \`node design/build-tokens.mjs\` and commit the result.`,
    );
    process.exit(1);
  }
  console.log(`design/tokens.json: ${REGIONS.length} regions in sync.`);
} else if (drifted === 0) {
  console.log(`design/tokens.json: ${REGIONS.length} regions already in sync, nothing to write.`);
}
