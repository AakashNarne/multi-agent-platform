# Machine

The landing page's signature drawing: one agent drawn as an isometric (30°) line-art machine, rendered as inline SVG with a fixed `viewBox="0 0 1220 820"`. It scales with CSS width and keeps 1.25px strokes (`vector-effect: non-scaling-stroke`).

```tsx
import { Machine } from "@/components/machine";

<Machine pose="tools" ground="stone" className={styles.stage} />
```

It is a server component with no client code. The pose is applied as static SVG `transform` / `opacity` attributes, so the drawing is complete with JS off and under reduced motion. About 165 elements per pose, the same in every pose.

## Files

- `geometry.ts`: isometric projection `P(x, y, z)` and the drawing primitives (box faces, cylinders, plane matrices, gear outline). World units, z up. `S = 0.9` world → SVG.
- `poses.ts`: the pose table and every helper the stage needs. This is the single source of truth.
- `machine.tsx`: the drawing. Every part is drawn *assembled*, and poses only translate or rotate part groups.
- `machine.module.css`: colours as local custom properties per ground (DESIGN.md values, set on the `<svg>`, so it doesn't depend on globals).

## Part contract

Each `<g data-part>` is a group that the timelines target. `PART_SELECTOR` maps every `PartId` to its selector.

| PartId | Element | Moves |
|---|---|---|
| `housing` | body; dial face on the front (24 h ticks, 00/06/12/18), nameplate seat, vents | static |
| `hand` | dial hand, inside `housing`, in the dial-face plane | `rotate` (deg clockwise from 00; 15° per hour) |
| `io` | input chute + sheet (right side), output tray + paper (front) | static |
| `guides` | dashed alignment lines (stack corners + nameplate slide); one `<path data-variant>` per pose | group `opacity`; variants crossfade |
| `role` | nameplate ("research") | slides out along world x |
| `model` | finned core, "local" | lifts |
| `core-light` | teal outline on the core (model "lights") | `opacity` |
| `memory` | ribbed drum | lifts |
| `drum` | index mark on the drum's top cap, top plane | `rotate` (quarter turn = 90) |
| `tools` | cartridge stack | lifts |
| `tool:web` `tool:python` `tool:sql` `tool:files` | `<g data-part="tool" data-tool="…">`, nested in `tools` | extra lift + slide along world x |
| `schedule` | 24 h time-switch wheel, fixed hub ("07:00") and index | lifts |
| `gear` | the wheel and its outlined ochre 07:00 tappet, top plane | `rotate`; the schedule chapter turns it +105° until the tappet meets the index |

Other markers: the dash-dot centre axis is `<g data-axis>`. Nothing animates `d`: the axis and the guides are pre-drawn once per pose (`<path data-variant="<pose>">`, see `AXIS_VARIANT` / `GUIDE_VARIANT`, poses with identical lines share one) and only the current pose's variant is visible; timelines crossfade neighbours by opacity. The `<svg>` carries `data-pose`, `data-ground`, and `data-live` (present when `running`, which turns the hand and the status lamp rust).

Rotations are applied *inside* a face-plane matrix (`planeMatrix`), so `rotate` spins a part in its own isometric plane rather than in screen space. CSS sets `transform-origin: 0 0; transform-box: view-box` on `hand`, `gear` and `drum`. Each one's local origin is its centre.

## Callout contract

`<g data-callout="role|tools|memory|model|schedule">` holds:
- `<path data-leader>`: `M pin L elbow`, drawn once with the pin where it sits in the callout's own pose (`calloutLines(k)`).
- `<path data-rule>`: `M elbow H end`, the fixed rule under the label.
- a pin (ring + dot) in `<g data-pin>`, drawn at the same reference pin.

  Pins ride on moving parts. `calloutTransforms(k, pin)` returns the pin's `translate` and the leader's `matrix` for any pin position (the matrix keeps the elbow fixed and the stroke weight unchanged), so a timeline tweens a pin proxy and writes those two `transform` attributes; no `d` morphs. Stroke-draw leader then rule with `svg.createDrawable`. Then one `<text>`: a title line (`01  Role`) and one or two plain-words benefit lines, stacked up from the rule in em. The copy (benefit pre-broken into lines of at most 27 characters) lives in `CALLOUT_COPY`.

Callout state per pose is `on` (1), `dim` (0.38) or `off` (0). See `calloutTargets(pose)`.

Labels sit in fixed 224-unit columns: right starting at x 852 (schedule, tools, model, role), left ending at x 400 (memory, set ragged-left so it grows away from the machine). Text is `var(--machine-callout-size)`, 12 SVG units by default. At ~900px rendered width that's ~9px, so raise it on small renders.

The `view` prop crops the drawing (registration marks follow the crop). `STAGE_VIEW` (x 160–1100, y 44–816) holds every pose and its callouts at 13 units; the landing's pinned stage uses it so the machine can be drawn at about 1px per unit.

## Poses ↔ chapters (STOREFRONT_PLAN.md)

| Chapter | Pose | What changes |
|---|---|---|
| 00 Assembled | `assembled` | everything together, hand at 06:40, no callouts |
| 01 Role | `role` | stack lifts apart along the axis, nameplate slides out, guides appear |
| 02 Tools | `tools` | cartridges spread and slide out, upper ones furthest (web → files) |
| 03 Memory | `memory` | drum lifted clear, index turns 90° |
| 04 Model | `model` | core lifted clear, teal light on |
| 05 Schedule | `schedule` | wheel turns so the 07:00 tappet meets the index; `POSE_GROUND` hints charcoal |
| 06 Run | `running` | back together, hand at 07:15, `data-live` (rust hand + lamp) |

Earlier callouts stay `dim` as the explode progresses. `assembled` and `running` show none.

## Driving it with anime.js

```ts
import { utils, animate } from "animejs";
import { PART_IDS, PART_SELECTOR, partTargets, calloutTargets, poseGeometry } from "@/components/machine";

// 1. Hand the server-rendered state over to anime once. Its CSS transform overrides the
//    SVG transform attribute, so set the current pose explicitly before building timelines.
const from = partTargets(pose);
for (const id of PART_IDS) utils.set(svg.querySelector(PART_SELECTOR[id]), from[id]);

// 2. Tween part groups to the next pose (x/y are SVG units, which equal CSS px inside the SVG).
const to = partTargets(next);
for (const id of PART_IDS) tl.add(svg.querySelector(PART_SELECTOR[id]), to[id], 0);

// 3. Axis and guides: crossfade the `data-variant` paths. Callouts: tween a pin proxy and write
//    calloutTransforms(k, pin) to the leader and pin on render, then stroke-draw leader and rule.
```

Only part groups, pins and leaders get transforms, and only opacity otherwise. Set `will-change` once while the drawing is in view, not per chapter.

## Ground

`ground="stone"` (default) or `"charcoal"`. Faces fill with `--ground` to hide lines behind them, so the `ground` prop must match whatever is behind the drawing. The landing stage flips by stacking a charcoal copy of the drawing over the stone one and fading it in with the background, so no colour tweens per frame.
