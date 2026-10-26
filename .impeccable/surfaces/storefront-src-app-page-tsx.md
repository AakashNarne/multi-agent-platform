---
version: 1
slug: "storefront-src-app-page-tsx"
primary_target: "storefront/src/app/page.tsx"
related_targets: ["storefront/src/app/pricing/page.tsx","storefront/src/app/marketplace/page.tsx"]
---

# Storefront landing — surface brief

Scope: `storefront/` public site. Pass 1 = landing (`/`), pricing, marketplace (+ listing detail). Pass 2 = cart, checkout, thanks, sign-in, account, admin. Mode: **Persuade**.

Audience: anyone who wants AI agents doing work on their own computer (not only developers). Job: understand what it is in one viewport, believe it's real and runs locally, download the free tier. Primary action: **Download free** (upgrade later). Prices: placeholders (`$—`) until the owner settles Free/Starter/Pro vs Basic/Pro.

Proof on hand: the real product (screens of the app, real tool names, real run tape shape), no customers, metrics or testimonials — none may be invented. Demo data is allowed when labelled as a demo.

Constraints: Next 15 / React 19, CSS Modules + custom properties (no Tailwind), anime.js v4 through a scope hook with revert, every animation honours `prefers-reduced-motion`, content readable with JS off. Stripe / NextAuth / license logic untouched.

## Direction contract

THESIS: One agent drawn as a precise line-art machine owns the whole scroll; it comes apart into its parts and reassembles running. Refuses the category's headline-over-feature-card-grid page.

OWN-WORLD: The app's instrument world — warm stone #dad6d1 for the drawing acts, charcoal #252423 for the "running" acts, hairline line-art, mono leader-line callouts, Barlow display, JetBrains Mono readouts; teal/rust/ochre only as state.

STORY: Visitor sees an agent is a machine they can understand (role, tools, memory, model, schedule), watches it run on its own computer, sees the workflow and marketplace, then downloads free.

FIRST VIEWPORT: Stone ground; isometric exploded agent machine filling centre-right ~65%; 78px hook lower-left with Download free (primary, charcoal) + See it run; hairline top nav; full-width HUD scrubber at the bottom with chapters 00–06 and a rust playhead.

FORM: The Exploded Machine, position 1 of the dealt hand (structure list: Live Run, Exploded Machine, Field Manual…). seed:11ea4ed3d900e4ac

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
