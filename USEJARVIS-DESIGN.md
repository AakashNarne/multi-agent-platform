# USEJARVIS-DESIGN.md — usejarvis.dev Visual Identity ("Brand Book III")

Single source of truth for the **SKIN** side of the theme synthesis. Extraction
only — no implementation decisions are made here beyond token naming. Pairs with
`DESIGN.md` (Apple, the structural SKELETON). Both are superseded by `THEME.md`
once the synthesis lands.

**Sources**
- **Primary — verbatim `:root` CSS** from the shipped usejarvis.dev homepage
  source (captured 2026-07-07). The site self-labels its token block
  *"Brand Book III · cool-tinted neutrals, light."* Every value tagged `(R)`
  below is copied directly from that stylesheet — not inferred.
- **Secondary — component CSS + rendered screenshot** for values expressed only
  in rules (radii, micro-label styling, dark feature-scenes). Tagged `(R-css)`.
- **Site copy** for the pebble-state semantics. Tagged `(C)`.

> **Extension noise ignored.** The captured HTML was passed through the
> **Dark Reader** browser extension (`data-darkreader-*` attributes,
> `--darkreader-*` variables, a `darkreader--override` stylesheet). None of that
> is usejarvis's design; it is a client-side recolor. All values here come from
> the site's own authored CSS.

**Provenance legend**
- `(R)` verbatim from the site's `:root` token block
- `(R-css)` verbatim from a component CSS rule (not in `:root`)
- `(C)` from site copy
- `(†)` interpolated to complete a scale — verify at implementation

> **⚠ Load-bearing finding for the synthesis.** usejarvis.dev's default surface
> is **light** (`--bg:#FAFBFC`); the token block is explicitly named
> *"…neutrals, light."* Its only dark surfaces are two **feature scenes** (the
> closing manifesto banner and the terminal/code cards) — showcase dark, not an
> app dark theme. So the task's "dark-first" premise is **not** inherited from
> this site; it stands on (a) the product/terminal identity, (b) the
> developer-tool dark-first convention in `color_defaults_research.md` §3/§5, and
> (c) an explicit product decision. This doc records what usejarvis *is*; the
> dark-first call is made in `THEME.md`.

**North star:** "a calm cool-slate room with one living object." Near-monochrome
cool-tinted neutrals; chromatic color rationed to a single **stateful object**
(the pebble) whose hue reports what the agent is doing; machine-precision
signalled by **uppercase monospace micro-labels** (wide tracking, muted, often
dot-prefixed) on signature elements; **soft cool-tinted elevation**; and a
recurring **notched corner** (top-right clipped) as the geometric signature —
while status pills stay fully round.

## Table of contents

1. [COLORS](#1-colors)
   1.1 [Neutral scale](#11-neutral-scale) · 1.2 [State colors](#12-state-colors) · 1.3 [Dark feature-scene palette](#13-dark-feature-scene-palette) · 1.4 [Semantic tokens](#14-semantic-token-observation)
2. [TYPOGRAPHY](#2-typography)
3. [SPACING](#3-spacing)
4. [RADII](#4-radii)
5. [SHADOWS / ELEVATION](#5-shadows--elevation)
6. [MOTION](#6-motion)
7. [Notes for implementation](#7-notes-for-implementation)

---

## 1. COLORS

Chrome is **cool-tinted near-monochrome** — every neutral carries a faint blue
cast (hue ≈ 210–220), distinct from Apple's near-neutral grays. Chromatic color
is absent from the chrome; it lives in the pebble state system and functional
status dots only. Interaction color is **ink-black / white**, never a hue.

### 1.1 Neutral scale (light — verbatim `:root`, all `(R)`)

| Token (site) | Hex | Role |
|---|---|---|
| `--bg` | `#FAFBFC` | canvas |
| `--raise` | `#FFFFFF` | raised surface (cards) |
| `--panel` | `#EFF2F5` | panel fill |
| `--panel2` | `#F6F8FA` | alt panel / section band |
| `--rule` | `#E2E7EC` | hairline border |
| `--rule2` | `#EDF0F3` | faint inner divider |
| `--ink` | `#13161A` | primary text |
| `--ink2` | `#535B63` | secondary text / 2nd heading tone |
| `--ink3` | `#677077` | tertiary text, links, micro-labels |
| `--faint` | `#9AA2AB` | faintest text / placeholders |

Poles are nudged off the extremes for canvas (`#FAFBFC`, not `#FFFFFF`) but
`--raise` *is* pure `#FFFFFF`; there is no pure-black surface in light mode.

### 1.2 State colors — the pebble palette (verbatim `:root`, all `(R)`)

usejarvis reports agent status by the color of the on-screen pebble. Each state
ships a **base hue** and an **AA-on-light text variant** (`-tx`) for labels:

| State (jarvis) | Base | Text variant | Copy meaning (C) |
|---|---|---|---|
| listening | `--listen #E63B2E` (red) | `--listen-tx #C2301F` | "red hears you" |
| speaking | `--speak #2D78FF` (blue) | `--speak-tx #1E5FD8` | "blue speaks" |
| asking / awaiting | `--hold #EAA40E` (amber) | `--hold-tx #8A6206` | **"amber waits for your yes"** — the signature governance signal |
| success / done | `--ok #2FA45E` (green) | `--ok-tx #1F7A43` | "green is the job landing" |
| idle | *glass* — `rgba(255,255,255,.07)` fill, no hue (R-css) | — | "clear glass means nothing is happening" |
| thinking | *white* — spinning conic ring `rgba(255,255,255,.98)` (R-css) | — | "white thinks" |

So there are **four chromatic states + two achromatic** (idle glass, thinking
white). The amber "asking" state is the identity's emotional center — it maps to
the "asks before anything irreversible" authority model, and reappears as the
approval-card accent and the `paybtn.hot` ring.

Functional status dots reuse these exact hues (e.g. nav `daemon` dot = `--listen`
red; workflow "live" dot = `--ok` green; problem-card dots cycle listen/hold/speak).

### 1.3 Dark feature-scene palette (`(R-css)` — showcase dark, not an app theme)

usejarvis's only dark surfaces are the closing **manifesto banner** and the
**terminal / code cards**. These are the closest thing to a jarvis dark palette:

| Role | Hex | Source |
|---|---|---|
| manifesto canvas | `#0B0D10` | `.manifesto` bg |
| manifesto border | `#232730` | `.manifesto` border-top |
| terminal canvas | `#0C0E11` | `.terminal` / `.codecard` bg |
| terminal bar | `#181C22` | `.terminal .bar` |
| dark ink (strong) | `#F5F7F9` | `.manifesto h2` |
| dark ink | `#E7EAEE` | `.manifesto` color |
| dark ink (code) | `#CDD3DA` | `.terminal .b` |
| dark muted | `#AEB4BD` · `#9AA1AA` · `#79808A` · `#6E757D` | manifesto links / bar / eyebrow / comments |
| dark accent highlight | `#FF6A5C` | `.manifesto h2 .hl` — a **brighter coral** than light `#E63B2E` |
| code green / blue | `#6CC08A` / `#6FA4FF` | brighter, desaturated state hues on dark |

Two takeaways for the dark synthesis: (1) jarvis's dark canvases (`#0B0D10`,
`#0C0E11`) are *very* dark — below the research L≈0.12–0.16 band — because they
are dramatic feature scenes, not a working app canvas (parallels DESIGN.md's
"dark showcase ≠ dark theme" note). (2) State hues **brighten and desaturate on
dark** (`#E63B2E`→`#FF6A5C`, code green/blue lift), exactly as
`color_defaults_research.md` §5.4 predicts.

### 1.4 Semantic token observation

| Token | Light | Dark (feature-scene) | Maps to |
|---|---|---|---|
| `bg-canvas` | `#FAFBFC` | `#0B0D10`–`#0C0E11` | `--bg` / manifesto·terminal |
| `bg-elevated` | `#FFFFFF` | `#181C22` (†, from bar) | `--raise` |
| `bg-panel` | `#EFF2F5` / `#F6F8FA` | — | `--panel` / `--panel2` |
| `text-primary` | `#13161A` | `#E7EAEE`–`#F5F7F9` | `--ink` |
| `text-secondary` | `#535B63` | `#AEB4BD` | `--ink2` |
| `text-muted` | `#677077` | `#79808A` / `#6E757D` | `--ink3` |
| `border-default` | `#E2E7EC` | `#232730` | `--rule` |
| interactive fill | `#13161A` (ink) | inverts to light | `.btn.solid` — NOT a hue |
| interactive contrast | `#FAFBFC` | — | `.btn.solid` label |

All shadow tints are a **cool blue-black** `rgba(20,30,45, …)` (R), never neutral.

---

## 2. TYPOGRAPHY

### Families (R)

| Role | Stack | Loaded |
|---|---|---|
| Display / body `--sans` | `"Familjen Grotesk", system-ui, sans-serif` | Google Fonts, `ital,wght@0,400..700;1,400` |
| Monospace `--mono` | `"Spline Sans Mono", ui-monospace, monospace` | Google Fonts, `wght@400;500;600` |

The **mono is a first-class chrome element**, not just code: status pill
(`daemon · :3142`), eyebrows, stat/trust bar, section captions
(`gmail.yaml · community-contributable`, `morning-brief.flow`, `brain · always
on`, `settings · summoned`), authority labels (`level 9 · make_payment · asks
first`), field micro-labels, toasts.

### Type scale (R-css — from the stylesheet)

| Step | Size | Weight | Tracking | Line-height | Usage |
|---|---|---|---|---|---|
| micro-label | 8–12px | 500–600, **mono** | +0.06em … +0.30em, UPPERCASE | — | pills, eyebrows, captions, tags |
| nav / small | 13.5px | 500 | — | — | nav links |
| button | 14px | 600 | — | — | `.btn` |
| body | 16px | 400 | — | 1.55 | `--sec-sub`, copy |
| lede | 18px | 400 | — | 1.55 | hero sub |
| pillar name | 19px | 700 | −0.02em | — | list item titles |
| h2 / section | clamp(28→44px) | 700 | −0.04em | 1.02 | section headers |
| h1 / hero | clamp(42→74px) | 700 | −0.045em | 0.96 | hero |

Two signature treatments: **two-tone headings** — the `<em>` continuation is
recolored to `--ink3` (e.g. "The native path" ink / "for AI agents" gray) — and
**very tight display tracking** (−0.045em at hero scale). Weight tops out at 700
(heavier than Apple's 600 ceiling). Headings use `text-wrap:balance`.

Micro-label recipe (the `--text-metadata` basis): `font-family: mono; font-size:
9–11px; letter-spacing: .1em–.18em; text-transform: uppercase; color: --ink3;
font-weight: 500–600` — frequently preceded by a 6–8px status dot.

---

## 3. SPACING

| Aspect | Value | Source |
|---|---|---|
| base grid | 4px | (R-css) values divisible by 4; micro-adjust to .5px on borders |
| content width | `max-width: 1100px`, gutter `0 32px` (20px ≤700px) | (R-css) `.wrap` |
| section padding | `clamp(72px, 9vw, 104px)` vertical | (R-css) `.section` |
| hero padding | `86px 0 92px` | (R-css) |
| button padding | `12px 20px` (14px small variant `9px 16px`) | (R-css) `.btn` |
| grid texture | 32px cells (hero), 24px cells (sidecar), lines `rgba(19,22,26,.035–.04)` | (R-css) |

Marketing layout is airy; product-UI "density" is a task descriptor, not an
observed usejarvis.dev value (only the landing page was captured).

---

## 4. RADII

usejarvis is **bimodal, but inverted from Apple**: containers/buttons get a
**notched rounded-rect**, while pills/tags/chips get **full-round**.

| Token | Value | Used for | Source |
|---|---|---|---|
| `--corner-sm` | `9px 2px 9px 9px` | **buttons**, small cards, nodes | (R) |
| `--corner` | `14px 3px 14px 14px` | cards, demo windows, panels, terminal | (R) |
| full-round | `999px` | **status pills, the "brain" chip, toggle switches** | (R-css) |
| glass drop | `50% 50% 50% 5–24px` (rotated 45°) | the pebble itself | (R-css) |

**The notch = top-right corner clipped to 2–3px** while the other three stay
9–14px. This is the single most distinctive geometric signature and it **directly
contradicts Apple** (DESIGN.md §4 mandates full-round pills for *all* buttons).
Resolution: this is component geometry, not a token *value*, so it is out of
scope for the token-layer task and belongs to the later screen-by-screen pass.

---

## 5. SHADOWS / ELEVATION

**Correction to first impression:** usejarvis is *not* flat. It ships a **real
three-tier shadow scale**, all on a **cool blue-black tint** `rgba(20,30,45, …)`
(never neutral black), paired with hairline borders:

| Token | Value | Source |
|---|---|---|
| `--sh-sm` | `0 1px 2px rgba(20,30,45,.06), 0 1px 1px rgba(20,30,45,.04)` | (R) buttons, small nodes |
| `--sh-md` | `0 2px 6px rgba(20,30,45,.06), 0 10px 24px -10px rgba(20,30,45,.18)` | (R) cards |
| `--sh-lg` | `0 3px 8px rgba(20,30,45,.05), 0 22px 48px -18px rgba(20,30,45,.24)` | (R) hero demo, dialogs, terminals |

Each is a stacked contact + ambient shadow. Elevation also uses surface steps
(`--bg` → `--raise`) and glassmorphism (`backdrop-filter: blur() saturate()` on
nav, approval cards, mobile menu). State glows add a colored ring
(`0 0 0 4–5px rgba(hue, .13–.25)`) on hot elements. So depth = soft cool shadow
+ hairline + occasional colored focus glow — richer than Apple's near-flat rule.

---

## 6. MOTION

Verbatim + observed (`(R)`/`(R-css)`):

| Token / behavior | Value | Source |
|---|---|---|
| `--ease` (signature) | `cubic-bezier(.2, .7, .2, 1)` | (R) — a soft, slightly-overshooting ease-out used site-wide |
| reveals | `opacity/transform .6–.7s var(--ease)`, `translateY(14–18px)` on scroll-in | (R-css) |
| micro-transitions | `.18s–.42s var(--ease)` (buttons, fields, approval card) | (R-css) |
| pebble breathe | `1.3s–2s` opacity/scale loops per state | (R-css) |
| thinking spin | `1.4s linear infinite` conic ring | (R-css) |
| asking glow | `2s` expanding amber ring pulse | (R-css) |
| pebble cursor-follow | JS lerp `0.16`, rotates to velocity, squashes with speed | (R-css/JS) |
| reduced-motion | full `prefers-reduced-motion` block disables all of the above | (R-css) |

Jarvis's `--ease` diverges from every Apple ease in DESIGN.md §6; it is a
candidate signature-motion token. No spring-physics numerics beyond the JS lerp.

---

## 7. Notes for implementation

**What usejarvis contributes to the synthesis (the SKIN):**
1. **Cool-tinted neutrals** — a blue cast in the whole ramp (`#13161A` / `#535B63`
   / `#677077` / `#E2E7EC` / `#FAFBFC`). Candidate identity for the neutral scale,
   replacing Apple's near-neutral grays.
2. **The pebble state palette** — exact hues with dark-mode brightening
   (`listen #E63B2E→#FF6A5C`, `speak #2D78FF→#6FA4FF`, `hold #EAA40E`,
   `ok #2FA45E→#6CC08A`) and AA text variants. Direct basis for the new
   `--state-*` tokens. usejarvis has 4 chromatic + 2 achromatic states; our app
   needs 6 (idle/thinking/awaiting/running/success/failed) — the remap is a
   synthesis decision, made in the investigation, **not here**.
3. **Uppercase monospace micro-labels** — mono, 9–11px, +0.1–0.18em tracking,
   muted `--ink3`, often dot-prefixed. Basis for the new `--text-metadata` token.
   **Font caveat:** jarvis uses Spline Sans Mono; our stack ships only SF
   Mono/system mono. Wiring `--text-metadata` to the existing mono stack needs no
   new dependency; adopting Spline Sans Mono would.
4. **Cool-tinted 3-tier shadow scale** — `rgba(20,30,45, …)`, contact+ambient.
   Richer than Apple's flat rule; a real elevation system we can adopt.
5. **The signature `--ease`** `cubic-bezier(.2,.7,.2,1)` and the notched-corner
   motif — identity flourishes for the later screen pass.

**What does NOT transfer cleanly (divergences to resolve in the synthesis):**
- **Notched-corner buttons/cards vs Apple full-round pills** — direct conflict;
  component geometry, out of scope for the token-values task. Note that jarvis
  *does* keep pills full-round, so the two systems agree on pill-shaped chips.
- **Familjen Grotesk display + 700 weight ceiling** vs Apple SF Pro / current
  Inter / 600 ceiling — swapping the display face + adding a font is out of scope
  and a dependency; synthesis keeps Inter/SF.
- **Light-first default** vs the product's dark-first identity — see the
  load-bearing finding; dark-first is decided on product + research grounds.
- **Very dark feature-scene canvases** (`#0B0D10`) vs the research-recommended
  L≈0.12–0.16 app canvas — jarvis's darks are showcase drama; the synthesis uses
  the research band for the working canvas, not jarvis's feature-scene black.

**Known gaps (do not fabricate):**
- No product-UI (dashboard) capture — only the landing page. "Dense information
  layouts" is a task descriptor, not an observed value.
- Dark tokens are drawn from two feature scenes, not a published dark theme;
  treat the dark column as showcase-grade, to be re-derived for an app canvas.
- Exact pebble glass/refraction is SVG-filter + gradient art, not tokens.
