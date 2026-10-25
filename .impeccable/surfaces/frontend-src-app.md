---
version: 1
slug: "frontend-src-app"
primary_target: "frontend/src/app"
related_targets: []
---

## Scope
The whole in-product app (`frontend/`): shell plus every route. Visitor mode: **Operate**. Storefront is out of scope; it inherits this world later, and scroll-driven storytelling (`onScroll` exploded views) belongs there.

## Audience and task
Anyone running AI agents on their own machine (see PRODUCT.md). Glance: what's running, what failed, what's next. Act: retry, stop, run, edit. They check in many times a day between long unattended stretches.

## Direction contract
THESIS: Every agent is a calibrated instrument. Its day is drawn as a 24-hour dial (run arcs, a now hand) and its anatomy as precise line-art machinery. The app refuses the sidebar + stat-tile + card dashboard and any blue/purple gradient palette.

OWN-WORLD: Warm charcoal ground #252423 for watching surfaces (Overview, Agents, Runs, Insights, the builder canvas), warm stone #DAD6D1 for authoring surfaces (forms, dialogs, docs). Ink is stone on charcoal and #252423 on stone. Colour only encodes state or identity: teal = ok, rust #B5483A = failed/live tick, ochre dashed = scheduled, slate and olive = agent identity. Hairline 1px line art at ~70% ink, tick rings, leader-line callouts in JetBrains Mono, a DIN-like grotesque (Barlow family) for everything else. No gradients, no glass, no shadows on cards.

STORY: Within one glance the visitor knows which agent is working, which failed and why, and what runs next. They retry or stop in one click, and open an agent to see its machine.

FIRST VIEWPORT (Agents/Overview): A top bar (wordmark, nav as normal-case text, Ollama health, New agent; Tauri traffic-light inset). Under it, tabs All / Running / Needs attention plus search. Then a hairline grid of agent dials, each with status chip, name, trigger, last/next run and actions inline. A failed agent shows its error line and a Retry button on the dial row. A live agent shows a red progress arc and a moving now hand. A dark HUD pill carries the day's tick timeline.

FORM: Grounded direction derived from the user's steer toward animejs.com (dial section), chosen over the rolled hand. seed: seed:25507edd72905911

SIGNATURE MOTION: Dials sweep in on arrival, the now hand moves in real time, a live run's arc fills as steps complete, and a failure turns one tick rust in one beat. The machine view (agent detail) assembles on load and explodes on scroll through its sections. Built with anime.js v4 (`createScope`, transform/opacity only, reduced-motion = instant).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Reference sketches (dev only)
`.impeccable/mocks/decision/anime-agents.html|png` (chosen), `anime-overview.html|png` (machine view language for agent detail).

## Open
- The now hand overlaps the 12 label: offset the label ring.
- Mono caps limited to drawing callouts; nav and labels in sentence case.
