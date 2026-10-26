# Storefront rebuild plan

Direction locked 2026-10-26: **The Exploded Machine** (sketch `.impeccable/mocks/storefront/exploded.html`).
Contract: `.impeccable/surfaces/storefront-src-app-page-tsx.md`. References: `.impeccable/refs/storefront-references.md` (+46 screenshots).

## Landing (`/`) — chapters, one fixed stage, scroll tracks drive it

| # | Chapter | Ground | Track | What scroll does |
|---|---|---|---|---|
| 00 | Assembled | stone | 1.5 lvh | Hero: machine assembled, idles (dial hand ticks). Blur→sharp load reveal. |
| 01 | Role | stone | 1 lvh | Parts lift apart along the axis; "01 ROLE" callout draws in (createDrawable). Copy: an agent is a job description in plain words. |
| 02 | Tools | stone | 1 lvh | Cartridges slide out one by one: web, python, sql, files. Real tool names. |
| 03 | Memory | stone | 1 lvh | Memory drum spins a quarter turn; callout. |
| 04 | Model | stone | 1 lvh | Model core lights; "local by default (Ollama), cloud optional". |
| 05 | Schedule | stone→charcoal | 1 lvh | Gear turns to 07:00; ground flips to charcoal. |
| 06 | Run | charcoal | 2 lvh | Machine snaps back together, face becomes the live 24h dial + streaming run tape (the Live Run sketch as the payoff). Labelled demo. |
| — | Chain | charcoal | normal | Several machines wired into a workflow schematic; wires draw on scroll. |
| — | Yours | stone | normal | "Stays on your machine": spec-sheet list (runs on, model, data, price one-time). |
| — | Marketplace teaser | stone | normal | 3 real-shaped listing plates, link to marketplace. |
| — | Close | charcoal | normal | Download free, OS line, then footer. |

Persistent: hairline nav (transparent → blur+rule after scroll), **HUD scrubber** (bottom, chapters 00–06, rust playhead, draggable with createDraggable, snaps to chapters, keyboard + links per chapter).

## Pricing
Plan columns (Free / Starter / Pro, prices `$—`), then one full comparison table (sticky header, grouped rows, mono values), FAQ as hairline rows. Manual-style parts/spec language.

## Marketplace (+ `[slug]`)
Linear-/method-style header with mono indices, filter tabs + search, listing rows/plates with a line-drawn schematic thumbnail that draws on hover, mono meta row, Install/Add to cart. Empty state designed (DB has no listings yet). Detail page: the agent's exploded mini-machine + spec table + buy.

## Engineering
- `animejs@^4` added; `lib/motion/` copied from the frontend (tokens, reduced, `useAnimeScope`). One `ScrollStage` client component; chapters are server-rendered text so the page reads fully with JS off / reduced motion (static exploded drawing + all copy).
- Machine SVG generated as a typed React component with named part groups (`<g data-part="tools">`) so timelines target parts.
- Fonts self-hosted via next/font (Barlow, Barlow Semi Condensed, JetBrains Mono). Tokens shared with the app's DESIGN.md.
- No Stripe/auth/license logic changes; existing components (add-to-cart, payment form) restyled only.

## Phases (revised after review)
1. **Foundations + fallback contract:** tokens, fonts, motion lib, nav (with Download free always visible), footer, primitives. Define the static machine component interface and the *static layout* first: every chapter in normal document flow with its own drawing pose. This is what JS-off, reduced-motion and phones get, so it must be complete on its own.
2. **Scroll engine, proven on all three modes at once:** machine SVG + ScrollStage + chapters 00–06, built on top of the static layout as an enhancement. Same phase: mobile mode, reduced-motion mode, HUD a11y, and a 60fps check (chrome-devtools performance trace, desktop + throttled CPU + 390px emulation). Nothing else gets built until this passes.
3. Rest of landing (chain, yours, teaser, close).
4. Pricing + marketplace + listing detail.
5. Responsive polish across the other pages, a11y sweep.
6. Detector + finish review (fresh reviewer) + fixes, dsh-review + Gemini on the diff, DESIGN.md storefront section. Then pass 2 (cart → admin).

## Review (2026-10-26): dsh-plan + Gemini (agy, gemini-3.8-flash-medium), both "approve with changes"

Accepted and folded in:
- **Mobile/perf/reduced-motion moved into Phase 2** (Gemini BLOCKER, dsh MINOR): the engine is proven on all modes before any other page.
- **Static layout is the base, scroll stage is the enhancement** (both MAJOR): JS-off and `prefers-reduced-motion` get every chapter in normal flow with a static drawing; no pinned blank height.
- **Phones (<768px) don't pin** (dsh MAJOR, Gemini MAJOR on iOS `lvh`): chapters stack; each drawing still animates once when it scrolls into view (onScroll trigger, not sync), so mobile keeps motion without fixed-stage jitter. Tracks use `svh`, not `lvh`.
- **No scroll progress in React state** (dsh BLOCKER): onScroll drives `timeline.seek()` on refs; observers attach after mount, re-measure on `document.fonts.ready` and ResizeObserver (Gemini MAJOR).
- **HUD drag/scroll feedback loop** (Gemini BLOCKER): a dragging flag suspends scroll→HUD sync during drag; drag issues a single scrollTo per frame.
- **HUD as an ARIA slider** (both): `role="slider"`, `aria-valuenow/min/max/valuetext` (chapter name), Arrow/Home/End/PageUp/PageDown, plus the visible chapter links.
- **Outcome before anatomy** (both MAJOR): the hero sub states the outcome in plain words ("agents that do your recurring computer work, on your own computer, free to start"), and every part callout says what it does *for you* ("Tools: lets it read web pages, run code, open your files"), not just its name.
- **Download free pinned in the nav** (Gemini MINOR).
- **Paint cost** (both MAJOR): only part *groups* get transforms (a handful of `<g>`s, not hundreds of paths); stroke-draw limited to callout leader lines; no full-stage filter/colour animation (the stone→charcoal flip is a background crossfade on a separate layer).
- Track heights harmonised: one token per chapter in a single config object (Gemini MINOR).

Rejected / adjusted:
- Gemini's `will-change: transform` on machine parts everywhere: adjusted, applied only while a chapter is active (permanent will-change on many layers costs memory, especially on phones).
- dsh's "disable all motion on phones": adjusted to triggered (non-pinned) animations, since the owner explicitly wants motion everywhere.
## Routing — storefront (decided by Haiku via route.sh, not the lead)

Done: 1–3 dsh · 4,6 Claude Haiku · 5 Claude Sonnet · 7 Claude Opus (in progress).

| # | task | tool | model | effort |
|---|---|---|---|---|
| 8 | Static landing layout | claude | sonnet | high |
| 9 | ScrollStage (after dsh-plan debate) | claude | opus | high |
| 10 | HUD scrubber | claude | sonnet | high |
| 11 | Mobile mode | claude | sonnet | medium |
| 12 | 60fps traces + fixes | lead | — | — |
| 13 | Run-mode finale | claude | opus | high |
| 14 | Chain section | agy | gemini-3.8-flash | high |
| 15 | Spec sheet + teaser + close | claude | haiku | medium |
| 16 | Pricing | claude | sonnet | medium |
| 17 | Marketplace list | agy | gemini-3.8-flash | high |
| 18 | Listing detail | claude | sonnet | medium |
| 19 | No-JS phone menu | claude | haiku | low |

Reviews after each phase: dsh-review + agy. Parallel jobs get disjoint file lists; the lead verifies every job.
