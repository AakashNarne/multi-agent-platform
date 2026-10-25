# UI Rebuild Plan — in-product app (`frontend/`)

Status: **draft, awaiting your OK.** Nothing in `frontend/src` has been touched yet.
Scope: `frontend/` only. Storefront comes after, on the same world.
Product truth: `PRODUCT.md` (written 2026-10-25 from your answers). Direction: picked on the decision page (Phase 1).

---

## What went wrong last time (so we don't repeat it)

| Failure you named | Root cause in the old builds | Rule this plan enforces |
|---|---|---|
| Generic SaaS layout | Started from "sidebar + stat tiles + cards" and styled it | Layout is designed per route from the task, not from a template. No stat-tile rows. No card-per-everything. |
| Default AI palette | Picked a "safe" accent (blue/indigo) + gradient wash on grey-blue | Palette comes from the chosen world and does jobs (identity, state). No gradients as decoration. |
| No personality | Personality was ornament (mark fields, dials) bolted onto a neutral shell | One **signature move** baked into the core screen (e.g. the programme grid) and reused across routes. |
| (also) process | Tokens + docs written before anything rendered; 400-line THEME.md defended against reality | DESIGN.md is written **after** the build, from what shipped. |

---

## Phase 0 — Clean slate  *(~10 min)*

You chose: throw away the uncommitted Sep 17 restyle, logic fixes included.

1. Safety net first (costs nothing, deletable later): `git stash push -u -m "sep17-restyle-discarded"`. Then `git stash drop` once you're sure. *(Say if you want it skipped.)*
2. Result = `HEAD 384cb4a` (unstyled semantic HTML, Radix behaviour intact).
3. Keep: `frontend/.claude/skills/anime-*` (anime.js v4 skills), `PRODUCT.md`, `.impeccable/`.
4. Baseline checks: `pnpm typecheck && pnpm lint && NEXT_DIST_DIR=.next-check pnpm build`, Playwright e2e (`pnpm e2e`) with backend up. Record what passes now so later breakage is ours, not inherited.
5. Re-index code graph: `codebase-memory-mcp cli index_repository` on the repo.

6. **Re-fix the run-state bug, written fresh** (Gemini BLOCKER): discarding the restyle also brings back the bug where nodes stay on "queued" when a fast run finishes before the socket subscribes. Phases 3, 4a and 4b screenshot live runs, so they would be verified against broken state. A small logic-only commit in `lib/workflows/run-state.ts` (reconcile node statuses from the terminal event's summary) plus a unit test, before any UI work.

---

## Phase 1 — Lock the world  *(you, ~5 min)*

You steered away from the rolled options toward **animejs.com's world**: warm stone ground and charcoal sections, precise line-drawn machinery, mono callouts on leader lines, a dark timeline-scrubber pill with one red tick, and a DIN-like grotesque.

Working translation, **"Agents are machines"**: each agent is drawn as a line-art mechanism built from its real parts (model = core, tools = modules, memory = disc stack, instructions = plate), with labelled callouts. The part an agent is using lights up while it runs. Run history is the scrubber.

Two mockups are in progress: Overview on stone, Agents on charcoal. When you OK them, the direction contract gets written to the surface brief (`impeccable surface-brief write`).

Guard (Gemini MAJOR): the metaphor never replaces plain words. Every drawing has a text equivalent ("Research Buddy · step 3 of 5 · searching the web"), and every action is a normal labelled button.

---

## Phase 2 — Foundations  *(~1 session)*

No visible screens yet; this is the material everything else is cut from.

| Piece | Where | Notes |
|---|---|---|
| Tokens (colour roles, type scale, spacing, motion durations/eases) | `src/app/globals.css` (CSS custom properties) + `src/lib/motion/tokens.ts` mirror | Plain CSS + CSS Modules. **No Tailwind/shadcn** (reset removed them on purpose; `ui-styling` skill not used). Semantic names only (`--ground`, `--ink`), so a second light/dark mode is a value swap, not a refactor (Gemini). |
| Line-art engine | `components/machine/` | SVG parts library (core, module, disc stack, plate, tick ring, leader-line callout) composed from an agent's real config. Built once; every route reuses it. |
| Fonts | `next/font/google` in `layout.tsx` | Self-hosted at build, no runtime fetch (works offline in Tauri). |
| Primitives restyled | `components/ui/*` (Button, Input, Textarea, Checkbox, Dialog, Sheet, Badge, Skeleton) | Keep Radix behaviour + forwardRefs; give `variant`/`size` real meaning again. |
| Signature component | e.g. `Pictogram` + `ProgrammeGrid` (or `DepartureBoard`/`LineDiagram`) | Built once, data-driven from `useAgents`/runs hooks. |
| Status vocabulary | `components/runs/run-status.ts` → one visual per status (idle/queued/running/ok/failed/cancelled) | Colour + shape + text; never colour alone (a11y). |
| Motion layer | `src/lib/motion/` on **anime.js v4** | `createScope` per component (React-safe cleanup), reduced-motion gate, transform/opacity only. API checked against context7 + local `anime-*` skills before use. |

Gate: a lightweight `/dev/kit` page showing each primitive's states. It's a checklist, not a polish target, because Phase 3 will reshape components (Gemini MINOR).

---

## Phase 3 — Shell + Overview  *(~1 session)*

The Overview carries the signature move, so it's built first and sets the bar.

- Shell: top bar, not a left sidebar. Keep the ⌘K finder (its behaviour exists in HEAD), a backend-down banner and Ollama health. In Tauri, the bar reserves the macOS traffic-light inset and sets `data-tauri-drag-region` (Gemini NIT).
- Overview: signature move at full scale with real data, plus "Needs you" (failed runs, retry) and the live run.
- States designed, not defaulted: backend down, no agents yet (first-run), everything quiet, one failing, many running.
- Verify: Impeccable finish review (fresh subagent), `impeccable detect`, screenshots 1440/1280/390.

**Checkpoint: you look at it in the browser before anything else is built.** If the world doesn't hold up on a real screen, we re-pick here, not after 8 routes.

---

## Phase 4 — Routes, in order of how often you'll use them

| # | Route | Key work | Effort |
|---|---|---|---|
| 4a | Agents (`/agents`) + agent form + run console | Form (AI-draft flow, tools, AI settings, raw JSON fallback), chat/run console with streaming, markdown + KaTeX | L |
| 4b | Library | Prebuilt gallery, try/install. Moved up because it's the first-run path for new users (Gemini MAJOR) | S |
| 4c | Workflows list | List + create | S |
| 4d | Workflow builder (`/workflows/[id]`) | React Flow theming via `--xy-*` vars, machine-style nodes, condition edges, inspector, run overlay. Split out because canvas zoom/pan styling is fiddly (Gemini MINOR) | L+ |
| 4e | Runs + run detail | Event tape, statuses, cancel | M |
| 4f | Schedules | Cron/webhook triggers; natural-language cron readout | M |
| 4g | Insights | The 4 series (now plain tables) → real charts drawn in SVG, table kept as fallback | M |
| 4h | Tools | Tool list + descriptions | S |
| 4i | Startup overlay (Tauri) | Boot sequence in the world's motion | S |

Each route = one PR-sized commit, own screenshot review.

---

## Phase 5 — Motion orchestration + perf audit  *(~½ session)*

Each component gets its own motion as it's built in Phases 2–4, inside the frame budget (Gemini MAJOR: one big motion pass at the end means rewriting transitions twice). Phase 5 only checks that the moments work together and that performance holds. Planned moments:
1. Live run: the running item visibly progresses (now-line / train / field) — the "felt from anywhere" principle.
2. Route arrival: one entrance per route, staggered, <400 ms.
3. Run completes / fails: a single state-change beat (not confetti).
4. Dialogs/sheets: spring open.
5. Workflow graph: draws in on load, nodes light up as the run walks the DAG.

Skills: `animate`, `anime-react`, `anime-timeline`, `anime-svg`, `animation-performance` (frame budget), `review-animations` (craft bar). Reduced-motion = instant state changes, no loss of information.

---

## Phase 6 — Harden + ship

- `impeccable audit` (a11y, perf, responsive) + `impeccable harden` (overlong names, 0/1/1000 agents, offline, errors).
- Chrome DevTools MCP: performance trace on Overview with 3 live runs; Lighthouse a11y ≥ 95.
- `npx -y react-doctor@latest frontend`, `osv-scanner scan -r .` (deps), Playwright e2e green (selectors updated where markup changed).
- `impeccable` documenter writes **DESIGN.md** + `.impeccable/design.json` from the built world. CLAUDE.md "deliberately unstyled" section rewritten.
- Then: storefront on the same world (separate plan).

---

## Tooling map (what gets used where)

| Tool | Used for |
|---|---|
| **impeccable** skill | Product context, direction round (done), surface briefs, craft floor, detector, finish reviewer, audit/harden/polish, DESIGN.md |
| **ui-ux-pro-max** | Cross-check palette contrast, type pairing, UX rules for forms/tables |
| **make-interfaces-feel-better** | Micro-detail pass (hit areas, focus, tabular nums, optical alignment) in Phase 6 |
| **anime-* skills + context7 MCP** | anime.js v4 API accuracy (v3 habits are the #1 bug source) |
| **animate / animation-performance / review-animations** | Phase 5 |
| **chrome-devtools MCP** | Live DOM/CSS inspection, perf traces, Lighthouse |
| **playwright MCP + `pnpm e2e`** | Interaction states, regression |
| **browser (browser_exec)** | Screenshot rounds at 1440 / 1280 / 390 |
| **codebase-memory MCP** | Find every call site before changing a shared component |
| **dsh-plan / dsh-review** (free) | Critique this plan; review each phase's diff |
| **agy (Gemini)** | Second reviewer on plan + diffs |
| **Claude Code CLI** | Hard multi-file phases (2, 3, 4a, 4b) per your effort-triage routing |
| Not used | `ui-styling` (Tailwind/shadcn: contradicts the reset), pollinations/agnes image gen (operate surfaces are built in code), aseprite (pixel art doesn't fit) |

---

## Decisions needed

1. **Direction**: OK the animejs-style mockups, or steer them.
2. **Safety stash** in Phase 0: keep (default, both reviewers agree) or skip?
3. **Dark/light**: ship the world's own split (stone for building, charcoal for watching), on semantic tokens so a full dark mode can be added later.
4. **Run-state fix**: rewrite it fresh in Phase 0 (default, Gemini's blocker) or leave it out like you said?

## Review log
- **Gemini (agy), CONDITIONAL APPROVAL:** accepted the blocker (run-state fix moves to Phase 0), Library moved earlier, motion built per component, semantic tokens, Tauri titlebar inset, workflow builder split into its own phase, `/dev/kit` kept lightweight.
- **Rejected:** "cut the tooling to 1 builder + 1 reviewer". Your standing routing is dsh + Gemini + Claude Code, and the tools are each used in one phase rather than all at once. Its direction pick (Transit) is moot because you chose the animejs world.
- **dsh-plan:** pending.
