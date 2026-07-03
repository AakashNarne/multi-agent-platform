# Empirical Foundations for a Developer/Operator App's Default Color Scheme

**Research date:** 3 July 2026 (Mumbai time)
**Scope:** Downloadable multi-agent platform, self-hosted, developer/technical-operator audience. This is the *evidence base* that should feed palette defaults — not a design decision. Where a common design-writing claim has no empirical research behind it, that is flagged explicitly.

---

## 1. WCAG 2.2 accessibility floor for productivity apps

### 1.1 Contrast ratios (unchanged from 2.1, restated)

From the W3C WCAG 2.2 Recommendation (5 October 2023):

- **SC 1.4.3 Contrast (Minimum), AA** — normal text ≥ **4.5:1**, large text (≥18pt / ≥14pt bold) ≥ **3:1**.
- **SC 1.4.6 Contrast (Enhanced), AAA** — normal text ≥ **7:1**, large text ≥ **4.5:1**.
- **SC 1.4.11 Non-text Contrast, AA** — UI components, focus indicators, and informational graphics against adjacent colors ≥ **3:1**.

Legal and procurement standards almost universally enforce AA; AAA is a stretch goal. Accessibility practitioners (Vision Australia; Make Things Accessible, 2025) recommend a "Goldilocks" body-text band of roughly 5.5–8:1 — above the AA floor but below the 21:1 harshness of pure black on pure white, which triggers photophobia and migraines for some users.

### 1.2 Focus indicators — what WCAG 2.2 actually changed

Contrast numbers did not change between 2.1 and 2.2. Focus did:

- **SC 2.4.7 Focus Visible** was promoted from AA to **Level A** — a visible focus indicator is now a base-level requirement (WebAIM, "WCAG 2.2 Overview").
- **SC 2.4.11 Focus Not Obscured (Minimum), AA** — the focused element cannot be *entirely* hidden by author content.
- **SC 2.4.13 Focus Appearance, AAA** — indicator area ≥ a 2 CSS-pixel-thick perimeter of the component, ≥ 3:1 contrast between focused and unfocused states (W3C; TetraLogical, 2023).

Practical consequence: the focus-ring token needs contrast tested against every surface it can appear on, not just the page background.

### 1.3 Prolonged-use / eye-strain evidence

The peer-reviewed literature is smaller than the number of blog posts suggests, but consistent:

- The **positive-polarity advantage** (dark text on light) for legibility of small text is well-replicated. Piepenbrock, Mayr & Buchner (*Ergonomics*, 2014) found smaller pupil size and better proofreading performance on positive polarity; Dobres, Chahine & Reimer (*Applied Ergonomics*, 2017) reframed the effect as a "negative-polarity disadvantage" that shrinks in real ambient lighting.
- Recent eye-tracking work (Sethi & Ziat 2023; Qiao & Wu, *Transactions in GIS*, 2023; While & Sarvghad, IEEE VIS 2024) confirms the pattern but complicates it: light wins in daylight; dark is competitive at night; older adults favor positive polarity for reduced fatigue; younger adults prefer negative polarity in dim environments largely for aesthetics.
- Palmén, Gilbert & Crossland (CHI 2023) show that **font grade (weight) must increase in dark mode** to match perceived readability of light.
- The **American Academy of Ophthalmology's** position is that digital eye strain relates to *how* people use screens (reduced blink rate, distance, breaks) rather than to mode.

### 1.4 Lightness range recommendations

- **Light canvas** — avoid pure white. Off-white in the OKLCH L≈0.97–0.99 band is design-team consensus (GitHub Primer, Anthropic tokens) and matches accessibility practitioner guidance. **No controlled empirical study specifically comparing #FFFFFF vs off-white for sustained-use fatigue was located.**
- **Dark canvas** — designers converge on the **#121212–#1E1E1E band** (Material Design 3; Smashing Magazine dark-mode guide; Muzli 2026). Body text ~87–95% opacity of white, not pure white, to avoid halation on OLED.

### 1.5 Pure black (#000) vs off-black on OLED-mixed populations

- **What is documented:** OLED pixels are off at #000, giving true blacks and OLED battery savings; LCD backlight stays on regardless. High-contrast dark themes on OLED produce pupil oscillation that colorists and video editors report as fatiguing (MediaLight 2021; TFTCentral 2024 — practitioner reporting, not controlled trials). Material Design's dark guidance recommends *against* #000 primary surfaces because layered elevation cues (surface-1, surface-2…) need gradations of dark that #000 cannot support beneath it.
- **What is not documented:** I could not find a peer-reviewed, controlled study directly comparing #000 vs off-black surfaces (#0A0A0A, #121212, #1D1D1F) for sustained-use reading performance or eye strain on a population mixing OLED and LCD devices. **Flag: this is design-team consensus and OLED practitioner reporting, not a randomized-trial finding.**

---

## 2. Cross-platform rendering realities

### 2.1 What each OS does with color

- **macOS** — full ColorSync ICC pipeline; Apple hardware since ~2016 renders **Display P3** natively.
- **Windows** — defaults to **sRGB**; color management historically inconsistent, improving with Windows 11 24H2 Auto Color Management. HDR further complicates SDR rendering.
- **Linux** — color management is DE-dependent (colord, KDE, Wayland compositors); many downloadable apps assume sRGB with no ICC transform.

Consequence: a saturated color specified for P3 (Apple hardware) is **gamut-clipped** into sRGB on most Windows and Linux hardware. Without a designed fallback, colors that look intentional on a P3 Mac look muted or hue-shifted on stock Windows laptops.

### 2.2 Where colors break

- **Gamma / EOTF mismatches** cause dark-grey banding on some Windows drivers.
- **High-chroma hues** outside sRGB (particularly pinks, oranges, greens) clip inconsistently.
- **Older monitors** (TN panels, uncalibrated office monitors) show reduced dynamic range; dark UI washes out.
- **HDR mode** can tone-map SDR content inconsistently, worst near-white and near-black.

### 2.3 Accent-color intensity that renders consistently

**No formal cross-platform rendering study was located** that empirically pins down "chroma X renders identically across sRGB/P3/HDR." Practitioner guidance (Evil Martians 2023–25; Bjango 2025):

- Keep accent chroma **inside the sRGB gamut boundary** if cross-platform parity matters more than P3 vibrancy — typically OKLCH chroma ≤ ~0.15–0.18 at mid-lightness, hue-dependent.
- Provide **explicit sRGB fallbacks** via `@supports (color: oklch(...))` or build-time fallback tokens, so P3 gets P3 and sRGB gets a hand-tuned neighbor rather than a browser-chosen clamp.

### 2.4 OKLCH as current best practice

Evidence OKLCH is the recommended token space in 2024–26:

- **Radix Colors v3** (2024) — switched to Display P3 with OKLCH-derived scales.
- **Tailwind CSS v4** (2025) — default palette migrated to OKLCH-specified colors (Bjango 2025).
- **Linear** — publicly documented (linear.app/now, 2024) that its theme generation moved to **LCH** for perceptual uniformity across elevation surfaces.
- **GitHub Primer** — HSLuv-based tooling (Primer Prism); philosophically the same move toward perceptually uniform lightness.
- Björn Ottosson's OKLab/OKLCH derivation (2020) targets the hue-shift problems HSL and LCH have when lightness/chroma change.

Verdict: OKLCH-generated scales are the current state of the art, primarily because perceptually uniform lightness lets a single ramp serve both light and dark without hand-tuning per step. Modern browser support is above 90%.

---

## 3. Category conventions in developer tools and automation platforms

Where a company publishes design-system docs that is Tier 1; otherwise Tier 2 (inspection). Where no docs are public, flagged.

| Product | Base neutrals | Accent strategy | Source tier |
|---|---|---|---|
| **Linear** | Warm-tinted; near-black dark surface with layered elevation | Historically desaturated purple; **2025 site removed most of it**, now near-monochrome with a single accent used sparingly | Tier 1 (linear.app/now; linear.app/brand) |
| **Vercel** | Pure black + pure white, one grey ramp | **No brand accent**; blue only for links, orange for errors | Tier 1 (vercel.com/geist/colors) |
| **Anthropic Console** | Warm ivory/oat (canvas ~#f0eee6, card ~#faf9f5) — light-first | Single **clay/terracotta accent** used only for the single most consequential CTA | Tier 1/2 (anthropic.com token inspection) |
| **LangSmith** | Cool-neutral greys, light default with dark toggle | Blue-purple (LangChain family) | **Tier 2 only — no public design-system doc found** |
| **Zapier** | Warm off-white light, muted dark | Orange (brand) as single accent on primary CTAs | **Tier 2 only** |
| **n8n** | Cool neutrals, light default + strong dark | Coral/red-orange in chrome; **multi-hue used functionally inside the graph** (node categories) | Tier 2 |
| **Retool** | Cool-neutral greys, light-first | Blue primary; standard semantic set | **Tier 2 only** |
| **Raycast** | **Dark-first**; deep near-black with layered elevation | Per-command tint accents (multi-color inside content); chrome monochrome | Tier 1 (developers.raycast.com API docs) |
| **Notion** | Warm off-white light, dark mode present but editor stays light-first | Restrained 10-color highlight palette for *user content*; UI chrome near-monochrome | Tier 1 |
| **GitHub** | Cool neutrals; **9 themes** (light/dark/dimmed/high-contrast/CVD variants) | Blue primary, functional semantic (green open, purple merged, red closed) | Tier 1 (Primer docs; github.blog 2023) |
| **Cursor / Windsurf** | Dark-first, VS Code-inherited | Single brand accent used sparingly | **Tier 2 only** |
| **Framer** | Bold black + white, monochrome-leaning | Blue for interactive; motion and typography carry the load | Tier 2 |

### Cross-cutting patterns

1. **Warm vs cool neutrals split roughly 50/50.** Anthropic, Notion, Stripe, Linear (post-refresh) lean warm; Vercel, GitHub, Retool, Raycast lean cool.
2. **Single-accent-used-sparingly dominates.** Vercel takes it furthest (no accent). GitHub is the main counter-example, and only because it needs semantic multi-color for merge/PR states.
3. **Restrained chroma.** Every inspectable token file keeps accents in the OKLCH 0.12–0.18 range at mid-lightness. Dark-mode accents run slightly higher chroma to fight the "muddy on dark" effect (Muzli 2026).
4. **Light-first vs dark-first is genuinely split by product identity.** Coding/terminal-adjacent tools (Raycast, Warp, Cursor, Arc, Linear) ship dark-first; documentation/writing/editorial-toned products (Notion, Anthropic, Stripe) ship light-first with a dark option.
5. **Semantic colors are conventionalized.** Green/amber/red/blue for success/warning/error/info is universal; violating it produces measurable user hesitation.

---

## 4. Cognitive load research for dense information interfaces

Empirical work on how *palette choices specifically* affect cognitive load in dashboards is thinner than the opinion-piece volume suggests. What exists:

- **While & Sarvghad (IEEE VIS 2024)** — n=134 across two age groups. The polarity that yielded better task performance on charts (bar/line/scatter) **varied on an individual basis** and **did not always match the participant's preferred polarity.** Neither mode was globally superior. This is the strongest recent evidence that "always ship dark by default" is not defensible on performance grounds.
- **Qiao & Wu (*Transactions in GIS*, 2023)** — eye-tracking on maps in day/night lighting. Ordering: **light-day > dark-night > light-night > dark-day**. Environment-appropriate polarity matters more than either mode absolutely.
- **Rüsch et al. (*Journal of Decision Systems*, 2025)** — real-time operational dashboards (n=65, self-report + eye-tracking). Participants explicitly flagged that **warnings and errors need color differentiation** for the interface to be usable; the study added red/yellow/black anomaly encoding on that feedback.
- **Laxton et al. (*BJA*, February 2024)** — color-coded medical trays under working-memory load. Color coding reduced visual search time and error rates. Not a dashboard study, but the mechanism (color-as-semantic-anchor reducing load) generalizes.

### On "one accent" vs "multiple semantic colors"

**Flag: no controlled study directly comparing "single restrained accent" vs "multi-color semantic" for dashboards was located.** The nearest empirical claim is that **decorative color use erodes the signalling value of semantic color** — if green is used for both "save" buttons and "success" toasts, users stop treating green as a success signal. This is convention supported by side-findings, not a head-to-head trial.

### Status colors and their relation to the primary accent

The strongest empirical thread is GitHub Primer's CVD work (github.blog, May 2023): green/red/amber semantics fail catastrophically for deuteranopic/protanopic users, which is why Primer ships CVD-specific themes that swap the *underlying hue* while keeping the semantic *token name*. Consistent with WCAG SC 1.4.1 (color is not the only means of conveying information), status color must never carry meaning alone.

---

## 5. Dark mode empirical data (2023–2025)

### 5.1 Usage share

Numbers vary wildly by source; most cited statistics trace back to a small number of surveys that are re-cited without re-verification. Well-anchored numbers:

- **Chrome Platform Status (Dec 2021)** — **~22% of Chrome web traffic** had `prefers-color-scheme: dark` set. Best-anchored figure because it is telemetry, not survey.
- **Stack Overflow Developer Survey 2020** — ~91–92% of surveyed developers preferring dark IDE themes. IDE-specific.
- **Consumer smartphone surveys 2023–24** — figures in the 70–82% range for "smartphone users enabling dark mode." **These are self-report with wide methodological variance; treat as directional.**
- **Self-hosted developer tools specifically** — **no robust telemetry located.**

### 5.2 Preferences by role / age / context

- **Developers/technical users** — every credible cohort-isolated source shows strong dark-mode skew for IDEs and terminals.
- **Age** — Sethi & Ziat 2023; While & Sarvghad 2024: older adults favor light for reduced fatigue; younger adults favor dark often for aesthetics, not performance.
- **Context** — Qiao & Wu 2023: environment-appropriate polarity beats fixed mode. Dark mode's demonstrable benefits are in low-ambient-light and OLED-battery terms, not general eye-strain reduction.

### 5.3 "System default" as the shipped default

**No controlled study located** measuring whether users expect `prefers-color-scheme` over an app-forced default. But industry convention across every product surveyed in Section 3 is to respect it on first launch and offer manual override — a practitioner consensus, not empirical proof.

### 5.4 Contrast and saturation adjustment for dark

- **Surface elevation** — Muzli 2026, Chyshkala 2026: dark needs **four elevation levels** (base, primary elevated, secondary elevated, overlay). #000 cannot support the ladder; a base in the L≈0.12–0.20 band can.
- **Accent adjustment** — many light-mode accents read muddy on dark and need a shifted variant (lighter and/or slightly more saturated). Radix, Tailwind v4, and Linear's LCH generator bake this in structurally rather than requiring per-color hand-tuning.
- **Text on dark** — Material Design 3: 87% opacity white for high-emphasis body text, not 100%, to avoid halation. Palmén et al. (CHI 2023): font weight/grade needs to increase in dark to match perceived readability of light.

---

## Practical implications for a self-hosted multi-agent platform

Synthesizing the findings into concrete defaults (no specific hex values — those are design decisions):

1. **Ship both modes; default to `prefers-color-scheme`.** The Chrome 22% telemetry and developer-skew evidence support offering dark; age/task-performance research does not support forcing it. System default with manual override is the defensible middle.
2. **Target body text at ≥7:1 (AAA) rather than the 4.5:1 AA floor.** The extra headroom absorbs sub-pixel rendering variance across macOS/Windows/Linux and older monitors. Reserve the 4.5:1 band for secondary or large text.
3. **Off-white light canvas; off-black dark canvas.** The empirical case for exactly which off-black is unsettled; what is settled is that **pure black precludes surface elevation** and that dark canvases need at least four lightness steps to encode hierarchy. Pick a base in the OKLCH L≈0.12–0.20 band and derive the ladder.
4. **OKLCH-generated scales with an sRGB fallback layer.** Majority best practice among developer-tool systems that publish tokens (Radix, Tailwind, Linear, Primer via HSLuv). Solves perceptual uniformity for both modes from a single ramp.
5. **One restrained accent, chroma capped for sRGB parity.** A single accent at OKLCH chroma ≈0.12–0.16 renders consistently across sRGB and P3 without hue-shift on stock Windows laptops. Reserve it for the single most important action per surface.
6. **Semantic status colors kept structurally separate from the brand accent**, and shipped with a CVD-aware variant (Primer's approach). If the brand ever becomes green or red, the semantic set must move.
7. **Focus indicator: 2 CSS px minimum, ≥3:1 against every adjacent surface, guaranteed non-obscured.** WCAG 2.2's genuinely new demand; a keyboard-heavy productivity app should treat this as a hard token constraint.
8. **Warm vs cool neutrals is a brand choice, not an accessibility one.** No evidence located that warm vs cool at equivalent lightness/contrast affects cognitive load or fatigue differently.

### Notable "no data found" flags

- No controlled study comparing #000 vs off-black surfaces for sustained-use fatigue on OLED-mixed populations.
- No head-to-head trial of "single restrained accent" vs "multi-brand-color" for dashboard task performance.
- No public design-system documentation from LangSmith, Zapier, Retool, Cursor, or Windsurf; Section 3 entries for those are inspection-level.
- No robust telemetry on dark-mode share specific to self-hosted developer tools.
- No empirical study measuring whether `prefers-color-scheme` as default matches user expectation better than either forced default.
