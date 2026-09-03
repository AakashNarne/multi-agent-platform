# THEME.md — Synthesized Theme (ground truth)

This is the single source of truth for the platform's theming foundation. It
**supersedes `DESIGN.md` (Apple)** and **`USEJARVIS-DESIGN.md` (usejarvis "Brand
Book III")**, which remain in the repo only as the two extraction sources.

**Synthesis principle.** Apple's structural rigor — type scale, spacing rhythm,
hairline borders, radii, motion vocabulary, two-tier semantic-token architecture
— is the **SKELETON**. usejarvis's visual identity — dark-first, cool-tinted
near-monochrome neutrals, a single restrained accent, an agent **state palette**,
and terminal-inspired monospace micro-labels — is the **SKIN**. Tuned throughout
by the empirical defaults in `color_defaults_research.md`.

This document changed token **values and defaults**. It did **not** redesign any
screen; component restyling (the notched corner, mono micro-labels applied to
surfaces, italic/two-tone headings) is a separate later pass.

---

## Synthesis decisions

### 1. Section-by-section: AGREE / DIVERGE / RESOLUTION

**Colors**
- **Agree:** near-monochrome chrome; one restrained accent used sparingly;
  off-white light canvas (Apple `#f5f5f7` ≈ jarvis `#FAFBFC`); no pure black
  dark canvas; blue as the interactive/link hue (Apple `#0071e3` ≈ jarvis
  `--speak #2D78FF`); flatness bias.
- **Diverge → resolution:**
  - *Neutral hue.* Apple grays are near-neutral (HSL hue 240, ~2–3% sat);
    jarvis is cool-slate (hue ≈ 213–216, blue cast). **Resolution:** dark
    neutrals adopt jarvis cool-slate as the primary identity; light neutrals
    keep Apple per the default rule. (Intentional light/dark hue asymmetry.)
  - *Dark canvas.* Apple ships `#000000`; jarvis feature-scenes are `#0B0D10`
    (OKLCH L≈0.09, too dark for a 4-level elevation ladder); research wants
    L≈0.12–0.20 off-black. **Resolution:** `#0d0f12` (cool, OKLCH L 0.168) —
    the deepest cool value that still supports canvas<wash<elevated<hover.
    (Literal "0.12–0.16" under-shoots what OKLCH yields for the named
    `#121212` band, which is itself ≈L 0.18; 0.168 is as close to 0.16 as the
    ladder allows.)
  - *Accent.* Apple = Action Blue `#0071e3`; jarvis has **no chrome accent**
    (buttons are ink-black/white), only the pebble coral `#E63B2E`.
    **Resolution:** keep Apple Blue. Coral as the brand accent would collide
    with the universal red = error/destructive semantic (research §3.5/§4) and
    with the new `--state-failed`; coral is instead reserved for the state
    palette. Blue is also the dev-tool convention (Vercel/GitHub/Retool links).
  - *Status vs state colors.* Apple HIG (`#34c759` green, `#ff9500` orange,
    `#ff3b30` red) vs jarvis pebble (`#EAA40E` amber, `#2FA45E` green,
    `#2D78FF` blue, `#E63B2E` red). **Resolution:** keep `--status-*` (Apple
    HIG) for existing destructive/success/warning UI; introduce a separate
    jarvis-derived `--state-*` set for the agent lifecycle. Two structurally
    distinct sets (research §3.5: keep semantic sets separate from the accent).

**Typography**
- **Agree:** sans + mono duality; tight display tracking (Apple −0.015em @80px,
  jarvis −0.045em @74px); `text-wrap: balance`; tabular/contextual numeral
  features.
- **Diverge → resolution:**
  - *Family.* Apple SF Pro / current Inter vs jarvis Familjen Grotesk.
    **Resolution:** keep **Inter** (default rule + avoids a font dependency).
  - *Weight ceiling.* Apple 600 vs jarvis 700. **Resolution:** keep Apple's 600
    ceiling (skeleton).
  - *Mono role.* Apple mono = code only; jarvis mono = first-class UI
    micro-labels. **Resolution:** adopt the jarvis treatment as tokens —
    `--text-metadata` (color) + `fontFamily.metadata` (mono stack). Available,
    **not applied** to any screen in this pass.
  - *Emphasis.* jarvis two-tone / italic headings. **Resolution:** achievable
    later with existing `text-secondary` + italics; no token change now.

**Spacing** — **Agree:** 4px base grid, generous section gaps, centered max-width
column. **Diverge:** jarvis 1100px / 32px gutter vs Apple/current 1440px.
**Resolution:** keep Apple rigor / current spacing (skeleton); no token change.

**Radii** — **Agree:** full-round pills (Apple `9999px` ≈ jarvis `999px`), small
container radii. **Diverge:** jarvis's **notched corner** (top-right clipped to
2–3px on buttons/cards) vs Apple's full-round buttons. **Resolution:** the notch
is component geometry, not a token *value* — out of scope. `--radius` stays
`0.375rem`. Notch deferred to the screen pass.

**Shadows / elevation** — **Agree:** hairline-led, minimal depth. **Diverge:**
Apple uses a neutral-black tint and near-zero shadows; jarvis uses a **cool
blue-black tint** (`rgb(20,30,45)`) with a soft contact+ambient 3-tier scale.
**Resolution (prefer jarvis):** adopt the cool tint (`hsl(216 38% 13%)` light;
near-black `hsl(220 40% 2%)` dark) and the soft contact+ambient structure, at
Apple-restrained depth.

**Motion** — **Agree:** animate opacity/transform only; honor reduced-motion;
180–450ms band. **Diverge:** eases — Apple's `cubic-bezier`s vs jarvis's
signature `cubic-bezier(.2,.7,.2,1)`. **Resolution:** keep Apple eases as the
default vocabulary (skeleton); add `--ease-jarvis` and `--duration-state` (220ms)
as available signature tokens for state transitions.

### 2. Impact analysis (components that visually shift)

The changes are token values + the default-mode flip, so **every screen shifts
in dark mode**; light mode is nearly unchanged. No layout, geometry, or
hierarchy changes.

- **All dark surfaces** (`bg-canvas/elevated/wash/hover`, `border`, `text-*`)
  move from neutral graphite (hue 240) to **cool slate** (hue ~214) and the
  canvas deepens `#111112 → #0d0f12`. Affects: sidebar, header, backdrop, cards,
  agents list, run console, workflow builder (React Flow canvas chrome),
  monitoring dashboard, preferences drawer, dialogs, inputs.
- **Text on dark** shifts to cool `#dbe0e6` (~87% white) — softer than the old
  `#e3e3e8`, still AAA.
- **Shadows** everywhere gain a cool blue tint and slightly softer spread
  (popovers, dropdowns, dialogs, the run dialog).
- **Backdrop grid** (`--grid`) cooled to hue 214.
- **Default mode = dark** → the whole app renders dark on a fresh load.
- **Light mode:** only shadows (cooler) and the new `--text-metadata` change;
  neutrals, accent, and status colors are unchanged.
- **Not expected to break:** every in-repo component consumes semantic Tailwind
  tokens, so they re-skin automatically. The one risk is any component with a
  **hardcoded** hex/rgb — those would not follow the new tokens. Verified clean
  by grep (see verification). No breakage observed at build/typecheck.

### 3. New tokens introduced

| Token | Light | Dark | Purpose |
|---|---|---|---|
| `--state-idle` | `#8a929b` `212 8% 57%` | `#6b7480` `214 9% 46%` | agent idle (jarvis "clear glass") |
| `--state-thinking` | `#6e56e6` `250 74% 62%` | `#9b87ff` `250 100% 76%` | processing (indigo; jarvis renders thinking achromatic) |
| `--state-awaiting` | `#e0980a` `40 91% 46%` | `#f2b23a` `39 88% 59%` | awaiting approval (jarvis amber "asks first") |
| `--state-running` | `#2d78ff` `219 100% 59%` | `#5c95ff` `219 100% 68%` | running (jarvis blue "speaking") |
| `--state-success` | `#1f9d57` `147 67% 37%` | `#46c07d` `147 49% 51%` | success (jarvis green "job landing") |
| `--state-failed` | `#e0392c` `4 74% 53%` | `#ff6a5c` `5 100% 68%` | failed (jarvis red, remapped to error) |
| `--text-metadata` | `#6b7078` `217 6% 45%` | `#8a929c` `213 8% 58%` | mono micro-label ink |
| `--ease-jarvis` | `cubic-bezier(.2,.7,.2,1)` | (same) | signature state-transition ease |
| `--duration-state` | `220ms` | (same) | state-transition duration |

Tailwind aliases added: `state.{idle,thinking,awaiting,running,success,failed}`,
`metadata` (color), `fontFamily.metadata` (mono), `transitionTimingFunction.jarvis`,
`transitionDuration.state`.

State-color mapping rationale: jarvis has 4 chromatic + 2 achromatic pebble
states; the app needs 6. Idle → jarvis's neutral glass. Awaiting/running/
success/failed → jarvis amber/blue/green/red directly (failed reuses the
listening-red, since the app has no "listening" state and red = error is
universal). Thinking is the one addition — jarvis renders it achromatic white
(unusable as a status color), so it becomes **indigo**, chosen to maximize
CVD hue-separation from running-blue. All are hand-tuned sRGB hexes (inherently
gamut-safe, so the accent chroma cap does not apply to them).

### 4. Migration decisions

- **`defaultTheme` `system → dark`** (`layout.tsx`). `enableSystem` stays on, so
  Light/System remain user-selectable and persist.
- **Default accent: CONFIRMED = Apple Action Blue `#0071e3`.** Coral considered
  and rejected (semantic collision with error/destructive + `--state-failed`).
- **Existing users' saved theme:** `next-themes` respects the stored `map:theme`
  value, so users who already chose a mode keep it; only fresh installs with no
  stored preference now default to dark. Not force-reset (acceptable at v0.9).
  "Reset to defaults" in Preferences now resets to **dark** (was "system").
- **localStorage keys: unchanged** (`map:theme`, `map:accent-scale`,
  `map:accent`). No migration/clear code.

---

## The spec

### Neutrals

Light path = Apple ramp (hue 240, near-neutral). Dark path = usejarvis cool
slate (hue ≈ 213–216). Role-stable ("gray-950" is always strongest ink).

| Semantic | Light | Dark |
|---|---|---|
| `bg-canvas` | `#f5f5f7` | `#0d0f12` (L 0.168) |
| `bg-wash` (panel) | `#f4f8fb` | `#14171b` |
| `bg-elevated` | `#ffffff` | `#1b1f25` |
| `bg-hover` / `bg-fill` | `#e8e8ed` / `#e2e2e5` | `#272c33` |
| `text-primary` | `#1d1d1f` | `#dbe0e6` (~87% white) |
| `text-secondary` | `#6e6e73` | `#aeb4bd` |
| `text-muted` | `#707070` | `#7c858f` |
| `text-metadata` | `#6b7078` | `#8a929c` |
| `border-default` | `#d2d2d7` | `#2a3038` |
| `border-strong` | `#858585` | `#3a424d` |

### Accent (interaction)
Action Blue `#0071e3` (constant across modes). Link/`text-accent` `#0066cc`
(light) / `#2997ff` (dark). Focus ring `#0071e3` (light) / `#2997ff` (dark).
User-selectable via Preferences; the OKLCH generator caps chroma at 0.15 (knee)
/ 0.16 (ceiling) for sRGB cross-platform parity.

### Status (Apple HIG, unchanged)
success `#34c759`/`#30d158` · warning `#ff9500`/`#ff9f0a` · destructive
`#ff3b30`/`#ff453a` (light/dark).

### Agent state palette
See the New-tokens table above.

### Typography
Sans = Inter (`--font-inter`), weights to 600. Mono = SF Mono/system stack.
`fontFamily.metadata` = mono, reserved for micro-labels. Type scale, tracking,
and numeral features per DESIGN.md §2 (skeleton, unchanged).

### Spacing & radii
4px base grid; `--radius` `0.375rem` with Tailwind `sm/md/lg`. Full-round pills
via `9999px`. (Apple skeleton; jarvis notch is deferred to the screen pass.)

### Shadows / elevation
Cool blue-black tint. Light: `--shadow-sm` = `0 1px 2px /.05, 0 4px 16px -4px
/.12`; `--shadow-md` = `0 2px 8px /.08, 0 16px 40px -12px /.20` (tint
`hsl(216 38% 13%)`). Dark: same structure, near-black tint `hsl(220 40% 2%)` at
higher alpha. `--shadow-glow` = accent-tinted ring + ambient.

### Motion
`--ease-standard` `cubic-bezier(.4,0,.6,1)` · `--ease-apple-web`
`cubic-bezier(.28,.11,.32,1)` · `--ease-out` `cubic-bezier(.25,.1,.25,1)` ·
**`--ease-jarvis` `cubic-bezier(.2,.7,.2,1)`**. Durations 180/300/450ms +
**state 220ms**. Opacity/transform only; reduced-motion disables non-essential.

### Contrast (culori wcagContrast, 2026-07-08)
- Body text AAA (≥7:1): light 15.46:1 · dark 14.46:1.
- Secondary/muted AA (≥4.5:1): light 4.66 / 4.55 · dark 9.20 / 5.13; dark
  metadata 6.10.
- Focus ring ≥3:1 vs every surface: light 4.31 (canvas) / 4.70 (elevated) /
  4.40 (wash) / 3.85 (hover); dark 6.37 / 5.49 / 5.96 / 4.66.
- Dark canvas OKLCH L 0.168; dark text-primary OKLCH L 0.905.

---

## Deferred to the screen-by-screen pass (not done here)
- Notched-corner buttons/cards (top-right 2–3px).
- Applying `--text-metadata` + mono micro-labels to signature elements.
- Two-tone / italic heading emphasis.
- Any per-screen density or layout changes.

---

## Themes

### The two-theme model

The product ships two themes and no more:

| `data-theme` | Role |
|---|---|
| `phthalo-green` | Default. Warm bone canvas (`#f8f6f2`) under a phthalo-green accent (`#123524` base). What a fresh install boots into. |
| `dark` | Opt-in. The previous default, unchanged in appearance. |

The old cool-slate **light** theme was retired. It existed as the passive
counterpart to dark and communicated nothing about the product; Phthalo Green
replaces it outright rather than sitting beside it, so there is exactly one
light-ground theme to maintain and it is the one with a point of view.

`enableSystem` is off. With two named themes there is nothing for a `system`
value to resolve to, and the theme is a product decision the user may override
rather than something the OS picks for them.

### Selection mechanism

Themes are selected by a `data-theme` attribute on `<html>`, written by
`next-themes` (`attribute="data-theme"`). Tailwind's `dark:` variant is wired to
the same stamp — `darkMode: ["selector", '[data-theme="dark"]']` — so existing
`dark:` utilities keep working without change.

Token blocks live in `frontend/src/styles/theme/`:

- `palette.css` — the accent ladders, plus one block of semantic tokens per
  theme. A bare `:root` carries the Phthalo values as the pre-hydration and
  no-JS fallback.
- `motion.css` — eases, durations, and the `--motion-*` tiers. Theme-independent,
  declared once.
- `elevation.css` — `--shadow-tint`, `--overlay`, and the shadow definitions.

`globals.css` imports all three ahead of the `@tailwind` directives, then holds
base element rules, the React Flow `--xy-*` bridge, utilities, and the
reduced-motion block.

The value the user picked is persisted twice: `localStorage["map:theme"]` (owned
by `next-themes`) and a `map_theme` cookie (written by `theme-cookie-sync.tsx`),
which lets the storefront and the app agree when both are served from the same
host. In production they are not — the storefront is public while the app runs
on the customer's machine — so each remembers its own choice there.

### Migration

An inline `<head>` script in `layout.tsx` normalises the stored value before
`next-themes` reads it. It never writes `data-theme` itself; there is one place
that stamps the attribute.

| Stored value | Result |
|---|---|
| `light` | rewritten to `phthalo-green` |
| `system` | rewritten to `phthalo-green` |
| any other unknown value | rewritten to `phthalo-green` |
| `dark` | left alone |
| absent | adopts the `map_theme` cookie if it holds a valid theme, else the default |

### Adding a third theme

1. Add a `[data-theme="<name>"]` block to `palette.css` defining **every**
   semantic token the existing blocks define. A partial block leaves the rest of
   the document on whichever theme's values happen to be inherited.
2. Add the name to `THEME_NAMES` and a label to `THEME_LABELS` in
   `frontend/src/lib/theme/themes.ts`.
3. Add a preview entry to `PREVIEWS` in
   `frontend/src/components/preferences/mode-selector.tsx`.
4. Run the contrast check below before shipping it.

The binary top-nav toggle flips between the default and `dark` only; anything
past two themes is chosen from the preferences drawer.

### Contrast targets

Every theme must clear these, measured with `culori`'s `wcagContrast`:

- Body text on canvas, wash and elevated: **AAA, ≥7:1**.
- Secondary, muted, metadata and accent text: **AA, ≥4.5:1**.
- Focus ring against all four surfaces: **≥3:1**.
- State and status colours used as non-text marks (dots, strokes): **≥3:1**;
  ≥4.5:1 wherever the same token also carries text.

### Rules

- **No hex, `rgb()` or `hsl()` literals in components.** Colour comes from a
  semantic token, always. The one sanctioned exception is a swatch that must
  render a theme it is not currently inside — the preview dots in
  `mode-selector.tsx` — and it carries a comment saying so.
- **No stock Tailwind palette classes** (`text-blue-300`, `bg-red-500`, …). They
  are fixed values that ignore the theme; use the semantic alias.
- **No `hsl(var(--<tailwind-alias>))` in JS style objects.** `--muted`,
  `--panel`, `--faint` and friends are Tailwind alias *names*, not custom
  properties — they resolve to nothing at runtime. Inline styles must name the
  real property: `--text-muted`, `--bg-wash`, `--border-default`.
- **Scrims come from `--overlay`,** never `bg-black/N`. The token carries the
  colour; the component keeps its own alpha.
- **Primitives stay out of JSX.** `--gray-*` and `--accent-light/dark-*` are
  inputs to the semantic layer only.
- **Durations and easing come from the motion tiers,** not literals — pick
  `--motion-fast`, `--motion-standard` or `--motion-morph`.
