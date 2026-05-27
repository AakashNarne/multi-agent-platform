# Roadmap

Living document. Captures product strategy, business model, and design direction so the codebase stays aligned with intent. Update whenever scope changes; the build phases in `CLAUDE.md` and `README.md` follow this doc, not the other way around.

## Product in one breath

A multi-agent platform you download, install, and run on your own machine. Customers configure agents, compose them into workflows, schedule them, and let them act through a sandboxed tool registry. A central storefront sells the license and hosts a two-sided marketplace where Pro-tier users sell agent and workflow templates to other users.

## Audience

Power users, indie developers, automation hobbyists, and small-business owners who already use local LLMs (Ollama) or are willing to bring their own LLM API key. Not mainstream consumers despite the B2C framing — copy and onboarding should assume a comfortable-with-Docker reader.

## Business model

One-time license sales plus a marketplace commission. Two SKUs.

### Basic license — $10 one-time

What the buyer gets:

- Download of the platform installer.
- Permanent license to use the platform on personal machines.
- Right to **buy** items from the marketplace.
- Standard agent/workflow templates.
- Community support (forum / discord, no SLA).

### Pro license — $25 total ($10 Basic + $15 upgrade)

Everything in Basic, plus:

- Right to **list and sell** items on the marketplace.
- Premium agent/workflow template pack.
- Priority email support.
- Auto-updater (Basic users update manually).
- Future Pro-only features as they ship.

Upgrade path: a Basic licensee can pay $15 anytime to upgrade to Pro. The storefront tracks the delta as a separate Stripe charge linked to the existing license.

### Marketplace commission — 17%

On every marketplace transaction (one user buying an item another user listed), the platform takes 17%. Stripe Connect handles the split automatically — the creator receives 83% directly into their connected account, the platform keeps 17%. Stripe's processing fees come out of the platform's cut.

### Revenue mechanics, conservatively

| Sales scenario | Platform revenue |
|---|---|
| 100 Basic licenses | $1,000 (gross), ~$915 net of Stripe |
| 100 Pro licenses | $2,500 (gross), ~$2,300 net |
| 1,000 marketplace transactions averaging $9 | $1,530 commission, ~$1,400 net |

A modest "100 paid users + 1,000 marketplace transactions in year one" mix nets ~$3,700–4,500. Enough to fund the next year's domain, a small VPS for the storefront, and one paid tool subscription.

### Why not subscription SaaS

We considered subscription SaaS but rejected it for v1. Running the platform centrally requires servers ($5–40/month minimum), GPU inference if we host Ollama (hundreds/month), multi-tenant isolation engineering, and full GDPR/security responsibility. Starting budget is $15. The one-time-license + marketplace model has $0 hosting cost for the platform itself (it runs on the customer's machine) and only ~$12/year for the storefront domain. Hosted SaaS becomes a credible v2 once we have revenue.

## Tier enforcement

The platform binary is the same for Basic and Pro. Tier is determined by a license key issued by the storefront and validated:

1. On first launch (online check, cached locally).
2. Periodically (every 7 days), against the storefront's license API.
3. Whenever the user attempts a Pro-gated action.

Offline grace period: 14 days. After that, Pro features lock until the license re-validates. Basic features keep working indefinitely without internet — only Pro requires periodic check-in.

License keys are HMAC-signed tokens carrying `{license_id, tier, issued_at, machine_fingerprint?}`. The signing key lives only on the storefront. The platform verifies signatures locally (no network call for signature itself) but still calls the storefront to confirm the license hasn't been revoked.

## Marketplace mechanics

### What can be sold

Phase 11 launches with two listing types:

- **Agent template** — a serialised agent configuration (role, goals, instructions, tools, memory config, llm config). Buyer imports it; their local platform creates an agent from the template.
- **Workflow template** — a serialised workflow DAG (nodes, edges, conditional logic) plus the embedded agent templates it references.

Future: tool plugins, prompt packs, scheduled-job templates. Each new listing type ships as its own phase, not as a config flag.

### Creator onboarding

Pro-tier users can become creators by completing Stripe Connect Express onboarding (Stripe hosts the KYC/bank flow, we just embed the link). After onboarding:

1. Creator publishes a draft listing from inside the in-product UI (or via storefront `/sell`).
2. Listing goes into a "pending review" queue (admin moderation, Phase 14).
3. Once approved, the listing is live on the marketplace catalog.

### Buyer flow

1. Browse marketplace (no login required).
2. Add to cart (login prompt if not logged in).
3. Custom checkout (Stripe Elements inline, no redirect to Stripe).
4. On payment success: webhook → order record → emit a download token.
5. The buyer's local platform polls the storefront's "my purchases" endpoint, sees the new entry, downloads and imports the template.

### Refunds and chargebacks

Refund window: 14 days, full refund of platform commission. The creator's portion is clawed back from their Stripe Connect balance. Chargebacks are absorbed by the platform's commission; if the chargeback exceeds the commission, the platform takes the loss (Stripe Connect rules — we accept this for v1).

## Design direction

**Minimalistic but bold.** That phrase came from Kishore and it should be visible in every storefront screen.

Concretely:

- **Type-led.** Display weight: 56–72 px on the hero, ~18 px body. Variable font (Inter Variable or similar) so we get bold without shipping multiple weights.
- **Two-colour world.** A near-black canvas, a near-white text, one accent colour used sparingly (CTAs, active states). No gradient soup, no glassmorphism, no shadows.
- **Generous whitespace.** Hero sections breathe; product cards leave room around them; the marketplace grid uses wide gutters.
- **Hard edges.** Rounded corners on inputs only. Cards and buttons square or 4 px corners maximum. Hairline borders, no soft shadows.
- **One animation pattern.** Subtle fade-in on scroll, no parallax, no hover bounces. The product is serious; the motion should be too.
- **No stock illustrations.** Real screenshots, monochrome diagrams, or nothing. Stock 3D blobs and AI-generated mascots are out.

Reference points (visual language, not feature parity): Linear's marketing site, Vercel's pricing page, Stripe's docs, Rauno's portfolio.

The in-product UI follows the same language but adds a dark/light toggle (already in the Phase 6 plan with `next-themes`). Tailwind tokens for both surfaces live in a shared `packages/ui/` if/when we extract one; until then duplicated, with the storefront treated as the source of truth.

## Phase build order (canonical)

Mirrors `CLAUDE.md` table. Reproduced here so this doc is self-contained.

| Phase | Scope |
|------:|-------|
| 0 | Repo scaffold |
| 1 | Infra (Docker Compose, Postgres+pgvector, Redis, Ollama, init SQL) |
| 2 | Backend skeleton + models (users, licenses, listings, orders, payouts included from day one) |
| 3 | Agent runtime — LangGraph graph, tool registry, vector memory, LLM call **stubbed** |
| 4 | Multi-agent workflows, WebSocket streaming |
| 5 | Scheduler, webhook + cron triggers, conditional logic |
| 6 | In-product Next.js shell (`frontend/`) |
| 7 | Agent builder UI |
| 8 | Workflow builder UI (React Flow) |
| 9 | Monitoring dashboard |
| 10 | Storefront shell (`storefront/`) — landing + pricing + minimalist bold design |
| 11 | Storefront: marketplace catalog + cart + custom checkout |
| 12 | Billing: Stripe one-time, Stripe Connect, license-key issuance + validation |
| 13 | LLM integration: Ollama + OpenRouter adapters — replaces Phase 3 stub |
| 14 | Admin dashboard (manage plans, moderate listings, refunds) |
| 15 | Hardening: rate limiting, structured logging, metrics, sandboxing, prod compose |

Note: LLM integration intentionally lands late (Phase 13). Phases 3–9 build against a stub provider that echoes deterministic responses so the UI and workflow runtime can be developed and tested without LLM dependencies. The first end-to-end "real intelligence" demo lands at the end of Phase 13.

## Out of scope for v1

These are explicitly future work. If one of these becomes urgent, lift it into the phase list with a written rationale.

- Hosted SaaS edition (we run the platform for customers).
- Team accounts, organisations, role-based access on a single license.
- Agent versioning, listing version history, semver for templates.
- Reviews, ratings, comments on marketplace items.
- Refund automation beyond a manual admin-triggered button.
- Multi-region deploy, CDN-served downloads.
- Mobile native app (storefront responsive web is enough).
- Localisation beyond English.
- Compliance certifications (SOC 2, ISO).
- Agent marketplace in a desktop-native wrapper (Tauri / Electron).

## Open questions

Things we deliberately deferred and will revisit at the named phase.

| Phase | Question |
|------:|----------|
| 2 | Email/password vs. magic link vs. OAuth-only for storefront auth. NextAuth supports all; pick before Phase 12. |
| 10 | Logo / wordmark. Placeholder text mark until we have one. |
| 11 | Cart persistence — server-side (Postgres) or localStorage with sync on login. Probably localStorage + sync. |
| 12 | License-key offline grace period (currently 14 days). Adjust based on first 100 users' feedback. |
| 13 | Default Ollama model — `llama3.1:8b` confirmed for v1. Note: there is no `llama3.3:8b`; Llama 3.3 only ships in 70B. If we want a current 8B model, options are `llama3.1:8b` (default) or `llama3.2:3b` (smaller, faster). |
| 14 | Listing-moderation policy — automated heuristics, manual review, or both. |

## Decision log

Record each major call here with date and reasoning. Future readers should be able to reconstruct why we did things.

- **2026-05-27** — Chose one-time-license + marketplace commission over subscription SaaS. Reason: $15 starting budget cannot fund hosted infrastructure. Subscription SaaS becomes a v2 candidate once we have ≥$500/month in marketplace revenue.
- **2026-05-27** — LLM adapters moved from Phase 3 to Phase 13. Reason: lets us build the platform, in-product UI, and storefront against a stubbed LLM provider without blocking on model behaviour, prompt tuning, or Ollama setup time during development.
- **2026-05-27** — Storefront lives in a separate top-level folder (`storefront/`) rather than inside `frontend/`. Reason: in-product UI (post-login, runs on customer machine) and storefront (public, runs on Vercel) have different deploy targets and different auth boundaries; sharing one Next.js app would entangle them.
- **2026-05-27** — Marketplace commission set at 17%. Reason: Apple/Google take 30%, Gumroad takes 10% + $0.30, Stripe Connect needs ≥~3% to cover the platform's processing fees on the gross. 17% leaves ~13–14% margin after Stripe and gives creators a noticeably better split than the App Store.
