# Storefront references — scroll storytelling brief

Measured at 1440×900 in Chromium, Oct 2026. Screenshots sit in this folder and are named `<site>-<page>-NN.png`. NN is the scroll stop, in order.
Grounds are fixed: stone `#dad6d1` / charcoal `#252423`, line-drawn technical illustrations, mono leader-line callouts, and a timeline-scrubber HUD.

---

## 1. animejs.com: the primary model (study it closely)
Shots: `animejs-scroll-00…14.png`

**Page skeleton (section height in viewport units, doc = ~23.4vh total):**

| # | Section | Height | Ground | What happens |
|---|---|---|---|---|
| 1 | `#intro` | 2.9vh | charcoal | Hero is 64px/700 DIN headline (lh 0.86) on the left and a circular "gauge" demo on the right. Coloured arc segments, tick ring and a dot-wave run live, not on scroll. Scrolling scrubs the gauge into an **exploded shaded 3D part** (`-02`) |
| 2 | `#toolbox` | 4.0vh | **stone** | Ground flips from charcoal to stone. The exploded assembly is redrawn as a **hairline line drawing**, rotated ~35°. 11 mono labels (14px, `#353432`) hang off it on **angled leader lines**: 6 right-aligned at top-right, 5 left-aligned at bottom-left (`-04`). Further scroll rotates the assembly to horizontal and fades the callouts out (`-06`) |
| 3 | `#features-gallery` | 8.0vh | charcoal | 8 child sections at 1vh each (Intuitive API → Responsive). One demo layer stays **fixed**, and each child swaps the H2 (52px, coloured per feature, e.g. ochre), a 3-line sub, the code snippet in the HUD card and the demo state (`-07…-11`) |
| 4 | `#modules` | 4.0vh | stone/greige | The line drawing comes back from a new angle and the HUD grows a **"Bundle size" stacked bar** + legend. Scroll toggles modules and the KB figure ticks down 27.13 → 11.50 (`-12…-13`) |
| 5 | spacer, `#sponsors` (1vh), `#get-started` (2vh), footer | — | stone | Static closing sections |

**Pinning mechanics:**
- Nothing uses `position: sticky`. Every `<section>` is a **tall, empty scroll track**. Its visual layer is a `.fixed-section` (`position: fixed`, 100vh), shown and hidden with opacity (`opacity: .001; pointer-events:none` when inactive).
- Sections carry data attributes such as `data-chapter="toolbox" data-label="TOOLBOX" data-enter-offset="-=100lvh" data-leave-offset="-=10lvh"`. Enter and leave thresholds are declared in markup and read by one ScrollObserver per chapter. Uses `lvh` units, not `vh`.
- One illustration persists across chapters and gets re-posed (rotate, explode, collapse) instead of being replaced. This continuity is why the page reads as authored.

**The HUD / timeline scrubber (`.sub-nav`):**
- `position: fixed; right: 64px; bottom: 64px; width ~336px`, as a dark card (radius 12px) on every ground.
- Inside is a 304×12px `.scroll-bar` whose ticks are drawn with a single `background: linear-gradient(to right, rgba(255,255,255,.15) 1px, transparent 1px)` repeated. There are no DOM ticks.
- It has 13 invisible `<a class="scroll-button" href="#chapter">` hit zones, one per chapter, at opacity .5.
- The red `.scroll-cursor` is moved by `transform: translateX(...)` from page progress. It is **draggable** (`touch-action: pan-y`), so the HUD doubles as scrubber and chapter nav. A `.scroll-cursor-ghost` previews the hover target.
- Cards stack **above** the bar per chapter: the code snippet with a copy icon in the features chapter, the bundle-size bar and legend in modules, then the sponsor tier. They slide in with `translateY(0%)` + opacity.

**Type & grid:** headings use DIN (700/800), body 16px, labels are a `Mono` face at 14px. Headings run 64 / 52 / 40px, tracking −0.5 to −1.3px. The container max is 1500px with a 64px gutter. The headline column is ~340px wide and pinned top-left, which leaves ~75% of the viewport to the illustration.
**Why it reads professional:** it's one object told in chapters, the HUD makes progress readable, there are almost no cards, the copy stays short (≤3 lines), colour comes only from the demos, and mono is used only for data and labels.

---

## 2. linear.app (home + /method)
Shots: `linear-home-00…05.png`, `linear-method-00…01.png`
- **Hero reveal = blur-to-sharp.** The H1 and the product screenshot start at `filter: blur(~20px)` + low opacity and resolve over ~800ms (`-00`). There's no slide-up.
- **Section rhythm:** 4 feature `<section>`s, each ~1.36vh, `padding: 128px 0`, with a **full-bleed 1px hairline divider** between them. Each has a 2-column header: H2 (48px/510, −1.06px, lh 1.0) on the left and a 3-line lede (~24px, grey) right-aligned to the same baseline, then a large UI artifact below it.
- **Type scale:** 72 (closing CTA) / 64 (H1) / 48 (H2) / 20 (H3) / 17 body (lh 1.6, max 410px). Tracking ≈ −0.022em on all display sizes. Weight 510 is used instead of bold.
- **Nav:** fixed, 73px tall, transparent bg + `backdrop-filter: blur(20px)` + `border-bottom: 1px solid rgba(255,255,255,.08)`. Max width 1436px.
- **Isometric line illustrations** in a 3-up row separated by vertical 1px rules, with no card boxes (`-02`). This is the closest match to our line-drawing language.
- **/method** pairs a serif display H1 (Tiempos, 128px/400) with a sans body. The ToC has numbered entries (`2.1`, `2.2`) set in mono and right-aligned, with **dashed** dividers between groups (`-01`). We can lift this for docs and the marketplace index.
- *Professional because:* restraint (one accent), real product UI used as the illustration, numbers in mono, and dividers instead of boxes.

## 3. teenage.engineering (OP-1 product page)
Shots: `te-op1field-00…04.png`
- The page is **22vh** tall. Its spine is a full-width product render that rotates and crops as you scroll: top-down in `-01`, raking macro angle in `-04`. The product is treated as the landscape.
- **Callouts are tiny uppercase sans (≈12px), 3-line blocks** placed in the negative space next to the feature they describe ("NEW! HARDENED GLASS / HIGH RESOLUTION…"). There are no boxes, icons or arrows.
- The **changelog as typography** section (`-03`) is ~60 centred uppercase lines, one per improvement, at body size. It reads as a spec sheet rather than a feature grid. Copy this as our "what's in the box" list.
- No visible H1/H2 elements, no global nav chrome, and an off-white `#f0f0ef` ground. The only fixed UI is a floating bag button.
- *Professional because:* spec-sheet honesty, product-as-hero, and typographic lists in place of icon cards.

## 4. gsap.com
Shots: `gsap-home-00…03.png`
- `#home-animate` is a **4.3vh pinned track**: one sentence ("GSAP allows you to effortlessly animate … to your animations") is split per word and per letter. Words scrub through states such as dim → lit, a highlight pill wiping in, and letters dropping (`-02`, `-03`).
- Copy scrubbing works at 65px (−0.01em, lh 1.2). Sections outside the pin use ~108–140px vertical padding.
- Nav is 127px with a full-width hairline under it inside the 1384px container, which is a strong "drafting table" edge.
- *Takeaway:* scrub **text state** (opacity 0.15 → 1 per word) as a cheap, legible pinned beat. *Avoid* their playful blobs and gradients, which are off-brand for us.

## 5. raycast.com (home, /pricing, /store)
Shots: `raycast-home-00…03.png`, `raycast-pricing-00…02.png`, `raycast-store-00…01.png`
- Sections are `padding: 224px 0` (very generous), with containers at max 1204px. Section H2s are deliberately **small (20px/500)**, with a two-tone sentence: the first clause white, the second grey ("It's not about saving time. *It's about…*").
- Keyboard-key tiles fade in from a dim grid as you scroll (`-02`). The illustration is built from the product's own primitives.
- **Pricing:** 3 plan cards on top (the middle one raised 16px, sub-tier segmented control inside the card), then **a full comparison table**: 5 columns, row labels with grey sub-lists, 1px column rules, ✓ glyphs and a thick 8px group separator between feature groups (`-02`). The prices are 64px numerals, `/ month` is in **mono**, and the annual math ("~~$120~~ $96 billed annually") is also mono.
- Billing toggle: a pill segmented control with a mono `-20%` chip.
- **Store:** 80px H1, then a 3-up featured row and a filter bar (segmented tabs left, platform toggle + `⌘K` search right), then the list. Each card holds icon, name, one-line description, author avatar and an Install button.
- *Professional because:* mono for every number, a real comparison table, and quiet small headers.

## 6. stripe.com
Shots: `stripe-home-00…02.png`
- Display type is **light weight (sohne 300)** at 48 / 56px with −0.02em tracking. That light weight is a big part of why it reads premium instead of "startup bold".
- Bento cards (`-01`) contain **live, real-data UI** (a checkout with line items, a usage meter, a token bar chart). They're never placeholders, and each card has an expand affordance.
- The stats section uses **border graphics and an "active indicator"** that travel along a hairline as you scroll. It works as an analogue of our HUD.
- Grid max is 1266px, section padding 80–96px. Dark and light sections alternate (`hds-mode--dark`) to mark chapters.
- *Note:* we keep the content density and drop the gradients.

## 7. rauno.me
Shots: `rauno-home-00…01.png`
- A **6.8vh "ghost" div** creates scroll length while a `position: fixed` strip of 720px tiles translates **horizontally** with vertical scroll. Vertical input becomes horizontal travel.
- A **tick-ruler minimap** at top centre, made of ~18 hairline ticks, shows the current tile as a hollow rectangle. Tiles carry 13px grey labels above them, and the cursor is a crosshair.
- Ground is `#ededed` with pure-black type: the same stone + ink logic as ours.
- *Takeaway for marketplace:* a horizontally scrubbed "featured agents" strip with a tick-ruler indicator.

---

## Do this on our storefront

**Global**
1. **One scroll engine, declarative chapters.** Each chapter is a tall empty `<section data-chapter data-label data-enter="-=100lvh" data-leave="-=10lvh">` track. Visuals live in one `position:fixed` stage that cross-fades layers. Drive it with anime.js `onScroll({ sync: true })` timelines, one per chapter. Use `lvh`.
2. **Persistent HUD scrubber** at bottom-right, 64px from the edges, 336px wide, charcoal card with r=12. Draw the tick bar as a repeating 1px gradient. A red cursor tracks progress, is draggable (`createDraggable`, x-axis) and snaps to chapters. Show a mono chapter label (`02 / ORCHESTRATION`). Per chapter, stack a context card above the bar: a code or CLI snippet, then the agent count, then the price.
3. **Nav:** transparent at the top, then after 8px scroll add a `1px rgba(37,36,35,.12)` hairline + `backdrop-filter: blur(16px)`. Height 64–72px. Container max ~1440px with 64px gutters.
4. **Type:** display 64/52/40px with −0.02 to −0.03em tracking and lh 0.9–1.0, weight 500–600 (not 800). Body 16–17px, lh 1.6, measure ≤ 420px. **All numbers, labels, prices, versions and keyboard hints go in mono at 12–14px.**
5. **Section rhythm:** 128px vertical padding outside pinned tracks, with full-bleed 1px hairlines between chapters instead of background boxes. Use ground flips (charcoal → stone) to mark acts, as animejs does.

**Landing**
6. **Hero (2.5–3vh track):** H1 in a ~340px column, top-left. On the right, a live "agent mesh" line drawing idles (`createTimer` loop). On scroll it **explodes into its parts**, with the scrub mapped to the timeline's `.seek()`.
7. **"Inside the machine" chapter (4vh, stone ground):** the exploded diagram as a hairline drawing. **Mono leader-line callouts** (planner, router, memory, sandbox, local model…) draw in with `svg.createDrawable` at progress 0.10–0.35, hold, then fade by 0.85 while the object rotates to a new pose.
8. **Feature gallery (N × 100lvh):** a fixed demo stage. Each sub-chapter swaps the H2 (one accent per feature), 2–3 lines of copy, and the HUD snippet. Re-pose the stage rather than cutting to a new one.
9. **Hero load:** a blur(16px) → 0 + opacity reveal on the H1 and the illustration, 700–900ms, `outExpo`, staggered 60ms by line. No translateY bounce.
10. **Spec-sheet block** (TE style): a centred uppercase list of every capability, one per line, at body size, before the CTA.

**Pricing**
11. Up to 3 plan columns (the middle raised by ≤16px), then **one full comparison table**: sticky header row, 1px column rules, grouped rows with thick 8px group separators, ✓ / mono values. Prices are 56–64px numerals with `/ month` and annual math in mono. Pill billing toggle with a mono `-20%` chip.
12. The HUD card on pricing shows a **live cost estimator** (agents × hours → monthly), and the cursor scrubs between plans.

**Marketplace**
13. Header uses Linear /method style: section list with mono indices (`03.2`) right-aligned and dashed group dividers. Filter bar: segmented tabs left, `⌘K` search right.
14. **Featured strip:** vertical scroll drives horizontal travel (rauno) through 3–5 agent "plates". Each plate is a line-drawn schematic of the agent's graph with mono I/O labels. A tick-ruler minimap shows position.
15. Agent cards: no gradients. Use a schematic thumbnail, name, one-line job, author, a mono meta row (`v1.4 · 12 tools · local`) and Install. Hover draws the schematic's lines (stroke-dashoffset) and doesn't scale the card.

## Never do (AI-generic tells)
1. Purple-to-blue gradients, glowing orbs, mesh-gradient blobs, or "aurora" hero backgrounds.
2. A 3×3 grid of identical rounded cards with an emoji or Lucide icon + bold title + 2-line blurb.
3. Every section fading or sliding up 24px on enter with the same easing. Motion must be scrubbed or meaningful, never decorative uniform reveals.
4. Glassmorphism cards with `backdrop-blur` and white 10% borders everywhere (blur is allowed only on the nav).
5. Generic hero copy ("Unleash the power of AI agents", "Supercharge your workflow") with a gradient-text keyword.
6. Fake dashboards or placeholder charts. Every illustrated UI must show plausible real data, with numbers in mono.
7. Pill badges stacked above every H2 ("✨ NEW", "FEATURES") and centred-everything layouts. Use left-aligned headers with an asymmetric grid.
8. Testimonial carousels with stock avatars and five-star rows, logo walls of made-up companies, and "Trusted by 10,000+ teams" without a source.
