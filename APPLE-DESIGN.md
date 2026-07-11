# DESIGN.md — Apple System Design Language

Single source of truth for the platform's theming foundation. Extraction only —
no implementation decisions are made here beyond token naming.

**Sources**
- Primary: Refero Styles — **Apple (apple.com), light** — style id
  `aecac5da-f397-4ddf-b71f-de1efc434cb8`
  (https://styles.refero.design/style/aecac5da-f397-4ddf-b71f-de1efc434cb8)
- Secondary: Refero Styles — **Apple (apple.com/macbook-pro), dark** — style id
  `764b6a64-c233-4e0f-b8e1-bc01e2f8aa16`
  (https://styles.refero.design/style/764b6a64-c233-4e0f-b8e1-bc01e2f8aa16)
- Supplement: Apple Human Interface Guidelines public system-color / motion
  values, used only where Refero has no data.

**Provenance legend** — every value is tagged:
- `(R)` extracted by Refero from apple.com
- `(H)` Apple HIG public value (not in Refero's extraction)
- `(†)` interpolated to complete a scale; verify at implementation time

**North star:** "white room with a single blue switch" (light) / "black void
with one lit object" (dark). Near-monochrome; one rationed blue; hierarchy from
surface steps and hairlines, never shadows; precision from negative tracking.

## Table of contents

1. [COLORS](#1-colors)
   1.1 [Neutral scale](#11-neutral-scale) · 1.2 [System accents](#12-system-accent-colors) · 1.3 [Semantic tokens](#13-semantic-token-proposal)
2. [TYPOGRAPHY](#2-typography)
3. [SPACING](#3-spacing)
4. [RADII](#4-radii)
5. [SHADOWS / ELEVATION](#5-shadows--elevation)
6. [MOTION](#6-motion)
7. [Notes for implementation](#7-notes-for-implementation)

---

## 1. COLORS

### 1.1 Neutral scale

Dynamic ramp: a step keeps the same *hierarchical role* in both modes (e.g.
`gray-950` is always "strongest ink"), so dark values run inverse to light.

| Step | Light | Dark | Anchors |
|---|---|---|---|
| gray-50 | `#f5f5f7` | `#161617` | (R) Frost canvas / (R) Charcoal |
| gray-100 | `#f2f2f7` | `#1c1c1e` | (H) systemGray6 |
| gray-200 | `#e5e5ea` | `#2c2c2e` | (H) systemGray5 · (R) Pebble `#e2e2e5` adjacent |
| gray-300 | `#d2d2d7` | `#3a3a3c` | (R) hairline border / (H) systemGray4 |
| gray-400 | `#c7c7cc` | `#48484a` | (H) systemGray3 |
| gray-500 | `#aeaeb2` | `#636366` | (H) systemGray2 |
| gray-600 | `#8e8e93` | `#86868b` | (H) systemGray / (R) Fog |
| gray-700 | `#6e6e73` | `#98989d` | (R) Slate Gray / (H) |
| gray-800 | `#424245` | `#cccccc` | (R) Steel / (R) Platinum |
| gray-900 | `#333336` | `#d1d1d6` | (R) Smoke / (†) |
| gray-950 | `#1d1d1f` | `#f5f5f7` | (R) Carbon ink / (R) Pearl |

Absolute poles (never flip): `white #ffffff` (R), `black #000000` (R).

### 1.2 System accent colors

Refero extraction confirms Apple's web surface rations **blue only**; the full
accent rainbow comes from Apple HIG system colors `(H)`.

**Brand action blues (R) — the product-consistent accent set:**

| Name | Light | Dark | Role (per Refero) |
|---|---|---|---|
| Action Blue | `#0071e3` | `#0071e3` | Filled buttons, selected states — the only chromatic interactive |
| Link Blue | `#0066cc` | `#0066cc` | Outlined actions, inline links (light mode) |
| Signal Blue | `#2997ff` | `#2997ff` | Decorative emphasis (light); links on dark canvas |

**HIG system palette (H) — light / dark pairs:**

| Accent | Light | Dark |
|---|---|---|
| blue | `#007aff` | `#0a84ff` |
| teal | `#30b0c7` | `#40c8e0` |
| mint | `#00c7be` | `#63e6e2` |
| green | `#34c759` | `#30d158` |
| yellow | `#ffcc00` | `#ffd60a` |
| orange | `#ff9500` | `#ff9f0a` |
| pink | `#ff2d55` | `#ff375f` |
| purple | `#af52de` | `#bf5af2` |
| red | `#ff3b30` | `#ff453a` |

Note: HIG dark accents are *brighter*, not darker — they compensate for the
black canvas. Use the HIG pairs for status/semantic color (success, warning,
destructive); use the brand blues for interaction.

### 1.3 Semantic token proposal

Role-based aliases the app consumes; components never reference primitives.

| Token | Light | Dark | Maps to |
|---|---|---|---|
| `bg-canvas` | `#f5f5f7` | `#000000` | (R) Frost / (R) Pure Black |
| `bg-elevated` | `#ffffff` | `#1d1d1f` | (R) white surface / (R) Graphite Surface |
| `bg-wash` | `#f4f8fb` | `#161617` | (R) Ice wash / (R) Deep Surface |
| `bg-hover` | `#e8e8ed` (†) | `#333336` | between gray-200/300 / (R) Elevated Surface |
| `bg-fill` | `#e2e2e5` | `#333336` | (R) Pebble button fill / (R) |
| `text-primary` | `#1d1d1f` | `#f5f5f7` | gray-950 |
| `text-secondary` | `#6e6e73` | `#86868b` | gray-700 light / (R) Fog |
| `text-muted` | `#707070` | `#6e6e73` | (R) Ash / (R) Slate Gray (disabled-tier) |
| `text-accent` | `#0066cc` | `#2997ff` | (R) Link Blue / (R) Signal Blue |
| `accent` (action) | `#0071e3` | `#0071e3` | (R) Action Blue — same in both modes |
| `accent-contrast` | `#ffffff` | `#ffffff` | (R) button label on blue |
| `border-default` | `#d2d2d7` | `#333336` | (R) hairline / (R) |
| `border-strong` | `#858585` | `#424245` | (R) Mist / (R) Steel |
| `ring-focus` | `#0071e3` | `#2997ff` | (R) 2px focus ring; brighter blue on dark |
| `status-success` | `#34c759` | `#30d158` | (H) green |
| `status-warning` | `#ff9500` | `#ff9f0a` | (H) orange |
| `status-destructive` | `#ff3b30` | `#ff453a` | (H) red |

---

## 2. TYPOGRAPHY

### Families

| Role | Stack |
|---|---|
| Primary | `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", Inter, system-ui, sans-serif` — (R) SF Pro Display ≥21px, SF Pro Text below; Refero's stated substitute is Inter |
| Monospace | `ui-monospace, "SF Mono", Menlo, monospace` (H — Refero returned no mono; apple.com has none) |

Font feature settings: `"numr"` enabled on numerals (R).

### Type scale (R — merged from both Apple extractions)

| Step | Size | Line-height | Letter-spacing | Weight | Usage |
|---|---|---|---|---|---|
| footnote | 12px / 0.75rem | 1.33 | −0.022em | 400 | legal, fine print, timestamps |
| caption | 14px / 0.875rem | 1.29 | −0.016em | 400 | labels, nav items, metadata |
| body | 17px / 1.0625rem | 1.47 | −0.016em | 400 | default body copy |
| callout | 21px / 1.3125rem | 1.24 | −0.005em | 300 | subheads — the "whisper voice" |
| title-sm | 28px / 1.75rem | 1.18 | +0.007em | 600 | card titles, section headers |
| title | 40px / 2.5rem | 1.14 | +0.011em | 600 | page titles |
| headline | 48px / 3rem | 1.08 | −0.015em | 600 | feature headers (dark-page scale) |
| display | 56px / 3.5rem | 1.07 | +0.011em | 600 | hero display |
| display-xl | 80px / 5rem | 1.05 | −0.015em | 600 | marketing hero only |

Weight rules (R): 300 = subheads/editorial descriptors; 400 = body & buttons;
600 = nav, titles, display — **the maximum**; 700+ never in UI chrome.
Negative tracking tightens as size shrinks in text sizes; display sizes on the
dark scale run negative throughout (−1.2px at 80px).

---

## 3. SPACING

4px base grid (R values all divisible by 4, except the 10px dark element gap).

| Token | Value | Source |
|---|---|---|
| space-1…space-6 | 4 / 8 / 12 / 16 / 24 / 32px | (†) 4px ladder through Refero anchor points |
| element gap | 12px (light pages) · 10px (dark pages) | (R) |
| card padding | 24px (light) · 28px (dark, pairs with 28px radius) | (R) |
| section gap | 64px standard · 120px hero-class | (R) |
| button padding | 11px × 15px (standard pill) · ~18px horizontal (large buy pill) | (R) |
| page gutter / max width | content max ~980px text · 1440px page; full-bleed sections with internal centering | (R) |

---

## 4. RADII

Apple's system is bimodal — small radii for containers, full-round for
interactives. (R) values with the task's scale mapped:

| Token | Value | Used for |
|---|---|---|
| radius-0 | 0 | full-bleed imagery, hero photography |
| radius-sm | 8px | cards, images, inputs (light-page system); small elements |
| radius-md | 10px | small dark-page elements |
| radius-lg | 28px | dark-page cards, spec bars — pairs with 28px padding |
| radius-full | 980–999px (`9999px`) | ALL buttons, pills, tags, nav capsules — "non-negotiable" (R) |

Rule (R): never a radius below full-round for buttons, never above 8px for
light-page cards/images. The 4/12/16px steps in the generic scale are **absent**
from Apple's system — include them as unused ladder steps only if needed.

---

## 5. SHADOWS / ELEVATION

**Philosophy (R, both extractions): shadows are systematically avoided.**
Depth = surface color steps + 1px hairline borders. "Flatness is the signature."

Surface ladder (R):

| Level | Light | Dark | Use |
|---|---|---|---|
| 0 canvas | `#f5f5f7` | `#000000` | page background |
| 1 | `#f4f8fb` (wash) | `#161617` | featured section bands, deep fills |
| 2 | `#ffffff` / `#e2e2e5` fills | `#1d1d1f` | cards, footers, sub-nav |
| 3 | — | `#333336` | active tabs, highlighted UI on dark |

The **only** sanctioned shadow (R): product/media imagery grounding —
`rgba(0,0,0,0.22) 3px 5px 30px`. Never on cards, buttons, nav, panels.

App-necessary overlays Refero has no data for (H, flagged for implementation):

| Level | Suggested definition | Use |
|---|---|---|
| overlay-1 | `0 4px 16px rgba(0,0,0,0.12)` + hairline border | popovers, dropdowns |
| overlay-2 | `0 12px 40px rgba(0,0,0,0.25)` + hairline border | dialogs, command palettes |

Keep overlay shadows soft/large-blur; the hairline border does the separation.

---

## 6. MOTION

**Gap: Refero returned no motion data.** All values below are (H) — Apple
public/observed standards — and should be validated during implementation.

| Token | Value | Use |
|---|---|---|
| ease-standard | `cubic-bezier(0.4, 0, 0.6, 1)` | generic in-out |
| ease-apple-web | `cubic-bezier(0.28, 0.11, 0.32, 1)` | apple.com signature ease-out — panel/nav transitions |
| ease-out | `cubic-bezier(0.25, 0.1, 0.25, 1)` | element entrances |
| duration-short | 150–200ms | hovers, fades, color changes |
| duration-medium | 300ms | reveals, dropdowns, accordions (UIKit default 0.3s) |
| duration-long | 400–500ms | page-level transitions, sheets |
| spring (if used) | response ≈ 0.4s, damping ratio ≈ 0.8 (UIKit `spring(response:dampingFraction:)`) | draggable / physical elements |

Motion principles consistent with the system: animate opacity + transform only;
no bounce on utility UI; reduced-motion must disable non-essential movement.

---

## 7. Notes for implementation

**Safe to expose directly as CSS variables**
- The full neutral ramp (§1.1), both modes — static hex, no computation.
- Brand blues and HIG accent pairs (§1.2) — static hex.
- All semantic tokens (§1.3) as `light`/`dark` variable sets.
- Type scale sizes/line-heights/letter-spacings (§2), spacing (§3), radii (§4),
  surface ladder + the single image shadow (§5), motion durations/easings (§6).

**Needs runtime or build-time computation**
- Hover/active tints of `accent` (`#0071e3` → darken ~8% hover, ~12% active):
  Refero has no hover-state data; derive with `color-mix()` or precomputed.
- `bg-hover` light (`#e8e8ed` †) — validate against real UI, or compute as
  `color-mix(in srgb, var(--gray-200) 60%, var(--gray-300))`.
- Focus ring alpha halo (e.g. `rgba(0,113,227,0.35)` outer glow) if wanted —
  derive from `ring-focus`.
- Any future user-selectable accent: regenerate the 3-tier blue set
  (fill / outline-link / decorative-bright) from one base hex.

**Intentional light/dark asymmetries (not simple inversion)**
1. **Canvas/surface flip:** light mode = gray canvas (`#f5f5f7`) with *white*
   cards; dark mode = *black* canvas with gray (`#1d1d1f`) cards. Elevation
   direction inverts: light elevates toward white, dark elevates toward gray.
2. **Accent blues brighten on dark:** links go `#0066cc` → `#2997ff`; HIG
   accents all shift brighter, not darker. The filled-button blue `#0071e3`
   stays identical in both modes.
3. **Density shifts:** dark (showcase) pages use bigger radii (28 vs 8), bigger
   section gaps (120 vs 64), tighter element gaps (10 vs 12). For this app,
   treat the light-page metrics as the default working set and the dark-page
   metrics as marketing/showcase variants — not as the dark-theme values.
4. **Text grays are asymmetric:** dark-mode secondary text (`#86868b`) is
   relatively brighter in its range than light-mode secondary (`#6e6e73`) —
   direct luminance inversion would land too dim.

**Known gaps (fill during implementation)**
- Motion: everything (§6) is HIG-supplement; Refero indexes static styles only.
- Full accent rainbow: Refero's Apple extraction rations blue; teal→red pairs
  are HIG values, not extracted from a shipped Apple surface.
- Hover/pressed/disabled state colors: not in Refero; derive per notes above.
- Monospace: no mono exists on apple.com; stack proposed from macOS system.
- Marked (†) values: `gray-900` dark, `bg-hover` light, the 4px spacing ladder's
  unnamed steps.
