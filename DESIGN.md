---
name: Agent Platform
description: A local control surface where every agent is a calibrated instrument.
colors:
  charcoal-950: "#1b1a19"
  charcoal-900: "#252423"
  charcoal-850: "#2c2b29"
  charcoal-800: "#343230"
  charcoal-700: "#45423f"
  stone-100: "#e7e4e0"
  stone-200: "#dad6d1"
  stone-300: "#c9c4bd"
  stone-500: "#8f8982"
  stone-600: "#6f6a64"
  ink-on-charcoal: "#ece8e2"
  ink-2-on-charcoal: "#cbc5bd"
  ink-3-on-charcoal: "#a19b93"
  ink-2-on-stone: "#4c4843"
  ink-3-on-stone: "#57534d"
  line-on-charcoal: "rgba(236, 232, 226, 0.13)"
  line-strong-on-charcoal: "rgba(236, 232, 226, 0.3)"
  line-art-on-charcoal: "rgba(236, 232, 226, 0.62)"
  line-on-stone: "rgba(37, 36, 35, 0.15)"
  line-strong-on-stone: "rgba(37, 36, 35, 0.34)"
  line-art-on-stone: "rgba(37, 36, 35, 0.68)"
  teal: "#4f9a8f"
  teal-ink: "#2f6e65"
  ok-text-on-charcoal: "#7cc2b7"
  rust: "#c4533f"
  rust-ink: "#a8402e"
  failed-text-on-charcoal: "#ee8f7b"
  ochre: "#c99a3e"
  ochre-ink: "#8c6a22"
  scheduled-text-on-charcoal: "#e2bd6f"
  slate: "#6f87a6"
  olive: "#8d9658"
  clay: "#b07c5b"
  sage: "#7fa08a"
  heather: "#9b8bb0"
  khaki: "#a39070"
  focus-on-charcoal: "#e9c46a"
  focus-on-stone: "#8c5a10"
  scrim: "rgba(12, 11, 10, 0.62)"
typography:
  display:
    fontFamily: "Barlow, Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "clamp(32px, 3.6vw, 56px)"
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Barlow, Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "28px"
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Barlow, Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "20px"
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Barlow, Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"tnum\", \"lnum\""
  label:
    fontFamily: "Barlow, Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.3
  figure:
    fontFamily: "Barlow Semi Condensed, Barlow, sans-serif"
    fontSize: "28px"
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  monogram:
    fontFamily: "Barlow Semi Condensed, Barlow, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.02em"
  data:
    fontFamily: "JetBrains Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "0.04em"
rounded:
  xs: "2px"
  sm: "4px"
  md: "8px"
  pill: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
  "7": "48px"
  "8": "64px"
  "9": "96px"
  gutter: "clamp(20px, 3vw, 40px)"
  page-max: "1480px"
  measure: "68ch"
  topbar: "56px"
components:
  button-primary:
    backgroundColor: "{colors.stone-200}"
    textColor: "{colors.charcoal-900}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "34px"
  button-primary-hover:
    backgroundColor: "#f4f1ed"
    textColor: "{colors.charcoal-900}"
  button-primary-on-stone:
    backgroundColor: "{colors.charcoal-900}"
    textColor: "{colors.stone-100}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "34px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink-on-charcoal}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "34px"
  button-outline-hover:
    backgroundColor: "{colors.charcoal-800}"
  button-destructive:
    backgroundColor: "transparent"
    textColor: "{colors.failed-text-on-charcoal}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "34px"
  button-sm:
    padding: "0 10px"
    height: "28px"
  status-chip:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2-on-charcoal}"
    rounded: "{rounded.pill}"
    padding: "0 9px 0 8px"
    height: "22px"
  status-chip-ok:
    textColor: "{colors.ok-text-on-charcoal}"
  status-chip-failed:
    textColor: "{colors.failed-text-on-charcoal}"
  status-chip-queued:
    textColor: "{colors.scheduled-text-on-charcoal}"
  input:
    backgroundColor: "{colors.charcoal-950}"
    textColor: "{colors.ink-on-charcoal}"
    rounded: "{rounded.sm}"
    padding: "7px 10px"
    height: "36px"
  agent-cell:
    backgroundColor: "transparent"
    padding: "24px"
  day-timeline-pill:
    backgroundColor: "{colors.charcoal-950}"
    textColor: "{colors.stone-200}"
    rounded: "{rounded.pill}"
    padding: "10px 14px 10px 20px"
  dialog-surface:
    backgroundColor: "{colors.stone-200}"
    textColor: "{colors.charcoal-900}"
    rounded: "{rounded.md}"
    padding: "32px"
    width: "min(640px, calc(100vw - 32px))"
  sheet-surface:
    backgroundColor: "{colors.stone-200}"
    textColor: "{colors.charcoal-900}"
    padding: "32px"
    width: "min(560px, 100vw)"
---

# Design System: Agent Platform

## Overview

**Creative North Star: "The Calibrated Instrument"**

Every agent is a precision instrument on a workbench. Its day is a 24-hour dial with a tick ring, run arcs coloured by outcome and a hand at the current time; its anatomy is an exploded line-art machine with leader-line callouts. The app reads like an instrument panel and a technical drawing, not a SaaS dashboard: ruled sections and hairline grids instead of boxes, one warm charcoal ground for watching and one warm stone ground for authoring.

Density is high but calm. Chrome recedes into 1px lines at low ink; colour is withheld until something happens. When colour appears it is either a *state* (ok, failed, scheduled, live) or an *identity* (which agent), and the two palettes never overlap, so "what happened" and "who did it" can be read at a glance. Personality comes from the drawings and their motion: arcs drawing in, a now-hand moving, a machine assembling. Never from ornament.

All tokens live in `frontend/src/app/globals.css`. Components read semantic names only (`--ground`, `--ink`, `--line-art`, `--ok`, `--failed-text`…), and the semantic layer re-resolves per ground.

**Key Characteristics:**
- Two warm grounds, charcoal (watch) and stone (author), switched with `data-ground="stone"`.
- Colour encodes state or identity only, never decoration.
- Hairline (1px) line art at roughly 62–68% ink; tick rings, dotted leaders, dashed construction axes.
- Barlow for everything readable, Barlow Semi Condensed for figures and monograms, JetBrains Mono for data only.
- Flat surfaces; depth only for overlays that float above the page.
- anime.js v4 motion inside `createScope`, transform/opacity/stroke-draw only, reduced motion lands on the end state.

## Colors

A warm, near-neutral charcoal/stone world with four state hues and six muted identity hues; no cool greys, no blue-purple accent.

### Primary
- **Warm Stone** (`stone-200`): the primary action fill on charcoal (button-primary, the first fold action) and the whole authoring ground. Hover lifts to `#f4f1ed`.
- **Warm Charcoal** (`charcoal-900`): the watching ground (Overview, Agents, Runs, Insights, builder canvas) and the primary action fill on stone (hover goes to `#000000`).

### State (semantic, never decorative)
- **Instrument Teal** (`teal`, text `ok-text-on-charcoal` / `teal-ink` on stone): completed OK. Dial arcs, timeline ticks, chip marks.
- **Signal Rust** (`rust`, text `failed-text-on-charcoal` / `rust-ink` on stone): failed **and** live. Failed arcs, failed chip (diamond mark), the live progress arc, the now-hand dot, the timeline now-marker, destructive buttons, attention cell tint (6% mix). Rust doubles for live because a live run is the thing demanding attention; shape disambiguates (pulsing dot vs. diamond).
- **Schedule Ochre** (`ochre`, text `scheduled-text-on-charcoal` / `ochre-ink` on stone): scheduled and queued, always drawn **dashed or outlined**, never solid.
- **Idle Stone** (`stone-600`): cancelled and idle marks.

### Identity (which agent)
- **Slate, Olive, Clay, Sage, Heather, Khaki** (`slate`, `olive`, `clay`, `sage`, `heather`, `khaki`): assigned by a stable hash of the agent id (`identityColor()` in `components/instrument/identity.ts`). Used only for the dial hub monogram and workflow schematic nodes. Muted on purpose so they never read as a state.

### Neutral
- **Charcoal ramp** (`charcoal-950` sunken / inputs / dial face / HUD pill, `charcoal-850` raised, `charcoal-800` hover, `charcoal-700`).
- **Stone ramp** (`stone-100` raised-on-stone and primary ink on stone, `stone-300`, `stone-500`).
- **Ink** three steps per ground: `ink` for primary text, `ink-2` for secondary, `ink-3` for labels, meta and tick labels. On stone, ink is `charcoal-900`.
- **Lines** three steps per ground: `line` for rules and grid hairlines, `line-strong` for control borders and dotted leaders, `line-art` for drawings.
- **Focus** (`focus-on-charcoal` amber / `focus-on-stone` deep amber): 2px focus-visible outline, caret, React Flow selection; selection highlight at 34% alpha.

### Named Rules
**The State-or-Identity Rule.** A coloured pixel must answer either "what happened" (teal / rust / ochre / idle) or "which agent" (identity hues). If it answers neither, it is ink or line.

**The Dashed Future Rule.** Anything that has not happened yet (scheduled, queued, conditional) is drawn dashed or outlined, never filled.

**The Two Grounds Rule.** Watching surfaces sit on charcoal; anything you type into in a dialog, sheet, finder or builder side panel sits on stone. Switch with `data-ground="stone"`; never hand-pick colours per ground.

## Typography

**Display / Body Font:** Barlow 400/500/600 (with Helvetica Neue, Helvetica, Arial)
**Figure Font:** Barlow Semi Condensed 400/500/600
**Data Font:** JetBrains Mono 400/500 (with ui-monospace, SF Mono, Menlo)

All three are self-hosted through `next/font` so the desktop app renders offline. `body` sets `font-variant-numeric: tabular-nums lining-nums` globally.

**Character:** A DIN-like engineering grotesque for words, its condensed sibling for read-at-a-glance figures, and a monospace reserved for machine values. It looks like an instrument legend, not a magazine.

### Hierarchy
- **Display** (500, `clamp(32px, 3.6vw, 56px)`, 1.08, −0.025em): the route fold headline only, one per route.
- **Headline** (500, 28px / 40px for bare `h1`, 1.08, −0.025em): dialog titles, `h2`.
- **Title** (500, 20px, 1.15, −0.01em): band headers, agent names in the dial grid, `h3`. Panes use 16px.
- **Body** (400, 14px, 1.5): default text; paragraphs capped at 68ch. Ledes run at 16px, `ink-2`, 62ch.
- **Label** (500, 12–13px, sentence case): nav, tabs, buttons (13px), field labels, table heads (12px, `ink-3`), chips (11px).
- **Figure** (Barlow Semi Condensed 500, 28px, 1.1): fold figures and readout cell values: counts and durations you read at a glance.
- **Monogram** (Barlow Semi Condensed 600, 11px): the two-letter dial hub, in `charcoal-900` on the identity fill.
- **Data** (JetBrains Mono, 11–12px, +0.04em): timestamps, cron strings, ids, numeric table columns, tape time/phase, dial hour labels (7.5px in the viewBox), timeline hours and clock, machine callouts.

### Named Rules
**The Mono-Is-Data Rule.** JetBrains Mono appears only on values a machine produced or a person must copy exactly: times, ids, cron, counts in tables, callouts in drawings. Never on headings, nav, buttons or prose.

**The Sentence-Case Rule.** Nav, tabs, labels and buttons are sentence case. The system has no uppercase tracking style and no kicker or eyebrow line above headings.

## Layout

- **Page:** max width 1480px (`--page-max`), centred, side gutter `clamp(20px, 3vw, 40px)`, top padding 32px, bottom 96px. Routes stack bands with a 48px gap.
- **Top bar:** sticky, 56px, grid of wordmark / horizontal nav / actions, hairline bottom rule. Under Tauri, left padding is 84px to clear the macOS traffic lights. There is no sidebar.
- **Fold:** the top of each route. Headline and one-line lede on the left, actions on the right (first action is primary), then a ruled row of figures (`dt` label 12px over a Barlow Semi Condensed figure). It collapses to one column under 760px.
- **Band:** a section with a ruled header (title left, meta right, min-height 44px, 12px under-padding). Band rows auto-fit at `minmax(min(100%, 420px), 1fr)` with a 48px gap.
- **Dial grid:** a hairline grid (shared 1px borders, no gaps) auto-fitting 420px cells; each cell is dial + body with 24px padding and gap. Under 480px the cell stacks and the dial shrinks to 112px.
- **Split:** two panes, 32px gap, single column under 960px.
- **Spacing rhythm:** 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 / 96. Use 8–12px inside components, 24px inside cells, 48px between bands.
- **Readout:** label, a dotted leader that fills the gap, then the value on the right: the instrument-legend line used for key/value facts.

## Elevation & Depth

Flat by default. Depth on the page comes from ground steps (sunken `charcoal-950` for inputs, dial faces and code, raised `charcoal-850` for hover), never from shadows. Only surfaces that float above the page get a shadow, and it is a large, soft ambient drop.

### Shadow Vocabulary
- **Overlay** (`box-shadow: 0 24px 64px -16px rgba(0,0,0,0.55), 0 2px 8px rgba(0,0,0,0.25)`): dialogs; finder panel uses the first layer only.
- **Sheet** (`box-shadow: -24px 0 64px -24px rgba(0,0,0,0.5)`): edge sheets.
- **Selection inset** (`box-shadow: inset 2px 0 0 var(--ink)`): selected table row. A 2px ink bar, not an elevation.
- **Ring** (`box-shadow: 0 0 0 1px var(--ink)`): selected builder node. An outline, not an elevation.

### Named Rules
**The Flat Page Rule.** Cards, cells, panes and bands carry no shadow. If something seems to need one, rule it with a hairline or drop it to the sunken ground instead.

## Shapes

Machined, small radii: 2px (`xs`) for kbd, skeletons and segmented options; 4px (`sm`) for buttons, inputs, nav items, fieldsets, code; 8px (`md`) for dialogs and the finder; full pill (`999px`) only for status chips, badges and the day-timeline HUD. Borders are always 1px (`--hair`). Sections are separated by rules, not enclosed in boxes; the base `Card` primitive is a top rule plus 16px vertical padding, not a box. Drawing geometry is circles, arcs, tick rings, dotted leaders and dash-dot construction axes (`14 5 2 5`), with `vector-effect: non-scaling-stroke` so line weight stays constant at any size.

**The Pills-Mean-Status Rule.** A fully rounded shape always carries a state or the clock. Buttons, inputs and containers stay at 4–8px.

## Components

### Buttons
Quiet, machined and outline-first.
- **Shape:** 4px radius, 1px border, 34px tall (28px `sm`, 42px `lg`, 34px square `icon`), 13px/500 label.
- **Primary (`default`):** the opposite ground as fill: stone on charcoal, charcoal on stone. Hover brightens (`#f4f1ed`) or deepens (`#000`). One per view: the first fold action.
- **Outline (base):** transparent, `line-strong` border; hover fills `ground-hover` and the border goes to `ink-3`. Active nudges `translateY(1px)`.
- **Destructive:** `failed-text` ink with a 60% rust border; hover is a 16% rust wash.
- **Ghost / Link:** borderless; link is underlined at `line-strong`, solid on hover.
- **Disabled:** 45% opacity, `not-allowed` cursor.

### Status Chip
The one place state gets a pill. 22px pill, 1px border, 11px/500 label, 7px mark.
- **OK:** teal dot, teal-tinted border. **Failed:** rust mark rotated 45° into a diamond. **Running:** rust dot pulsing (1.4s), 14% rust wash, ink label. **Queued:** ochre ring mark, dashed ochre border. **Cancelled:** idle ring mark.
- The mark's shape, not just its colour, differs per state.

### Badge
Same 22px pill as the chip without the mark: neutral, `success` (teal), `accent` (ochre), `destructive` (rust), `default` (primary fill).

### Inputs / Fields
- **Style:** sunken ground, 1px `line-strong` border, 4px radius, min-height 36px, padding 7px 10px; textarea min 96px. Select draws its chevron from two 45° hard stops.
- **Hover:** border to `ink-3`. **Focus:** 2px amber `focus` outline, 2px offset (global `:focus-visible`).
- Labels are 13px/500 `ink-2` above the field. Checkboxes and radios use `accent-color: var(--ink)`.

### Navigation
Top-bar text links: 13px/500, `ink-2`, 32px tall, 4px radius; hover goes to ink on the raised ground; the current page is ink with a 2px underline bar. Route tabs (All / Running / Needs attention) are borderless 13px labels over a hairline with a 2px ink bar under the selected tab. Segmented toggles are a 1px-outlined group whose pressed option inverts to ink-on-ground.

### Tables and Tape
DataTable: 13px body, 12px `ink-3` heads over a `line-strong` rule, 10px row padding, mono for numeric columns, hover raised, selected row gets `ground-hover` plus a 2px ink inset bar. Tape (the live event log): a ruled grid of mono time (8ch), mono phase (10ch), body and figure; failed rows turn `failed-text`, scheduled phases turn `scheduled-text`.

### Meter
A scale, not a progress bar: an 8px track of 1px tick marks every 10%, with a 4px ink fill that eases in over 640ms.

### 24-Hour Dial (signature)
`components/instrument/dial.tsx`, default 136px, drawn in a 120×120 viewBox.
- Midnight at top, time clockwise. 96 ticks (every 15 min) on a ring at r=50: hour ticks 4px, 6-hour majors 6px at 1.25 stroke, minor ticks at 55% opacity, all `line-art`. Mono 00/06/12/18 labels outside the ring.
- Run arcs at r=41, 7px stroke, butt caps, coloured by outcome (ok / failed / live / queued / cancelled). Scheduled runs today are 3px ochre dashes (`2 2.5`).
- A live run adds an inner 2px rust progress ring (r=25) over a 25% rust track.
- Now hand: 1.25px ink, round cap, short `ink-3` tail, rust dot at the tip.
- Hub: r=16 circle in the agent's identity colour, 2px ground-coloured stroke, two-letter condensed monogram in charcoal.
- Every figure the dial encodes is also printed as text beside it (`role="img"` plus an `aria-label` summary). The dial is a reading aid, never the only source.

### Agent Instrument cell
Dial left, body right: status chip and name (20px/500) on top, two-line role in `ink-3`, a facts list (`ink-3` labels, mono `ink-2` values, ellipsised), an error line in `failed-text` when it failed, and inline actions (Retry / Stop / Run). A cell needing attention gets a 6% rust wash; hover gets a 70% raised wash.

### Day Timeline pill (signature)
A dark HUD pill (`charcoal-950`, always stone ink regardless of ground, 1px 8% border): mono clock on the left, the day's track in the middle, summary on the right. The track has hourly 10px ticks and minor 6px ticks; runs are 2px-wide, 13px-tall ticks (failed ones 17px and rust; scheduled and queued are ochre outlines). The now-marker is a 1px rust line with a small downward triangle. Under 560px it becomes an 8px-radius block with the summary wrapping below.

### Agent Machine (signature)
`components/agents/agent-machine.tsx`: the agent drawn in exploded view along one dash-dot axis: instructions plate, memory disc stack, model core, and one tool part per enabled tool. Parts are 1px `line-art` strokes over ground-filled faces, with dashed `ghost` outlines for absent parts and a 2.5px rust arc when live. Each part carries a leader line ending in a dot and a two-line mono callout (11px `ink-3` title, 12px ink value) on a top or bottom row; live callouts turn rust. Every part comes from the agent's real config, and the same facts appear as text beside it.

### Tool Glyphs (signature)
`components/agents/tool-glyph.tsx`: one mechanical part per tool in a 24×24 box at a constant 1.25px non-scaling stroke. web_search = lens, http_fetch = connector plug, file_read = ruled plate, file_write = plate with scribing nib, python_exec = 8-tooth gear, sql_query = drum, mcp_call = two-pivot linkage. `ToolAssembly` mounts a template's parts on one shaft so a catalogue row reads as the machine that agent is built from. These line drawings are the system's only icon vocabulary.

### Workflow Schematic (signature)
`components/workflows/schematic.tsx`: a 200×60 line-art thumbnail. Steps are r=4.5 circles filled with their agent's identity colour and stroked `line-art`. Links are 1px hairlines, laid out left to right by longest-path depth over a dotted `1 5` axis. Conditional links are dashed `3 3`.

### Instrument Charts
`components/activity/instrument-charts.tsx` (Insights): hairline axes, tick marks, mono tick labels, "nice" 1/2/5×10ⁿ maxima. Marks are drawn as strokes carrying `data-draw` so the route's single entrance can draw them in.

### Dialogs, Sheets, Finder
Always on the stone ground. Dialog: max 640px, 8px radius, 32px padding, 28px title, footer ruled with right-aligned actions; scrim `rgba(12,11,10,0.62)`. Sheet: max 560px from the right with a hairline edge. Entrances are CSS: fade the scrim, rise 10px with 0.985 scale, or slide 24px, over 320ms `ease-out`.

### Motion
- **Tokens:** `--dur-instant` 90ms, `--dur-short` 180ms (hover and colour), `--dur-medium` 320ms (overlays), `--dur-long` 640ms (meters, draws); `--ease-out` `cubic-bezier(0.16,1,0.3,1)`, `--ease-in-out` `cubic-bezier(0.65,0,0.35,1)`. Mirrored in `lib/motion/tokens.ts` as `DUR` and `EASE` (`out(4)`, `inOut(3)`).
- **Engine:** anime.js v4 only, through `useAnimeScope()` (`lib/motion/scope.ts`), which wraps `createScope({ root })` and reverts on unmount or dependency change, so StrictMode and route changes don't leak.
- **One entrance per route:** each route or signature owns a single staggered arrival. Dial arcs draw in (`svg.createDrawable`, 700ms, 40ms stagger) while the hand swings −30°→0. Timeline ticks stagger at 18ms. Table rows stagger at 22ms. The machine's parts fly in along the axis (80ms stagger), then leaders draw, then callouts fade. Chart marks draw once from the route. Nothing re-enters on data refresh except when the run set changes.
- **Properties:** transform, opacity and stroke-draw only.
- **Reduced motion:** `setup` receives `reduced: true` and returns immediately, so elements render at their end state; the global media query collapses CSS animation and transition durations to 0.01ms. Information-bearing motion (a progress arc, the now hand) must still land on its true value.

## Do's and Don'ts

### Do:
- **Do** read every colour through semantic tokens (`--ground`, `--ink-*`, `--line-*`, `--ok`, `--failed-text`…) so the same component works on both grounds.
- **Do** put watching surfaces on charcoal and authoring surfaces (dialogs, sheets, finder, builder side panel) on `data-ground="stone"`.
- **Do** draw new figures in the instrument language: 1px `line-art` strokes, tick rings, dotted leaders, non-scaling strokes, mono callouts.
- **Do** print every number a drawing encodes as text too, and give the SVG `role="img"` with a summary label.
- **Do** separate sections with hairline rules and hairline grids; reserve the pill for status and the clock.
- **Do** give a new tool its own line-art part in `tool-glyph.tsx` at the 1.25px stroke rather than importing an icon.
- **Do** run motion through `useAnimeScope`, keep one entrance per route, and make the reduced path jump to end states.

### Don't:
- **Don't** build the sidebar + stat-tile + card-grid dashboard. Navigation is the top bar; figures live in the fold's ruled row; agents live in the hairline dial grid.
- **Don't** use blue or purple as an accent, a link colour or a CTA. Primary is the opposite ground; colour is state or identity only.
- **Don't** use decorative gradients, colour fades or glass (backdrop blur, translucent frosted panels). Hard-stop gradients that *draw* ticks or a chevron are drawing technique, not decoration.
- **Don't** put shadows on cards, cells, panes or bands. Shadows are for floating overlays only.
- **Don't** add kicker or eyebrow labels, or uppercase tracked captions, above headings.
- **Don't** set headings, nav, buttons or prose in JetBrains Mono. Mono is for data.
- **Don't** use a state hue (teal, rust, ochre) as an agent identity, or an identity hue to signal state.
- **Don't** fill something that hasn't happened yet. Scheduled and queued are dashed or outlined.
- **Don't** animate layout properties or add a second entrance to a route; don't use any animation library other than anime.js v4.
