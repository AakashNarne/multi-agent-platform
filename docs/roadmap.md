# Roadmap

Living document. Captures product strategy, business model, and design direction so the codebase stays aligned with intent. Update whenever scope changes; the build phases in `CLAUDE.md` and `README.md` follow this doc, not the other way around.

## Product in one breath

A multi-agent platform you download, install, and run on your own machine. Customers configure agents, compose them into workflows, schedule them, and let them act through a sandboxed tool registry. A central storefront sells the license and hosts a two-sided marketplace where Pro-tier users sell agent and workflow templates to other users.

## Audience

Power users, indie developers, automation hobbyists, and small-business owners who already use local LLMs (Ollama) or are willing to bring their own LLM API key. Not mainstream consumers despite the B2C framing — copy and onboarding should assume a reader who is comfortable running a package manager and a terminal command.

## Business model

One-time license sales plus a marketplace commission.

> **Revised 2026-06-01 — three tiers (Free / Starter / Pro).** This supersedes
> the original two-SKU model (Basic $10 / Pro $25) documented below; the old
> section is kept for history but the table here is canonical.

### Tier model (canonical)

| | **Free** | **Starter — $10** | **Pro — $30** |
|---|---|---|---|
| Build your own agents | 1 | 3 (delete one or upgrade to free a slot) | 10 concurrent |
| Pre-built first-party agents ("agents by us") | Yes | Yes | Yes |
| Models | Basic only (local Ollama) | + mid models (e.g. Gemma) | + premium (Claude, Opus 4.6) |
| Marketplace | Browse | Buy (cannot sell) | Buy **and** sell |
| Export / download own agent | No | Yes, $10 per download | Yes |

Notes / mechanics:

- **Pre-built agents are the Free-tier centerpiece.** A free user either builds
  one agent of their own or uses any first-party agent we ship. They run on the
  local Ollama model only.
- **Agent-slot enforcement.** Starter caps "own" agents at 3, Pro at 10. Hitting
  the cap prompts an upgrade or asking the user to delete an agent. First-party
  pre-built agents do not count against the cap.
- **Model gating** is by tier: `basic` (Ollama) for everyone, `standard`
  (Gemma-class) at Starter+, `premium` (Claude / Opus 4.6) at Pro. Each agent
  template carries a `model_tier`; the runtime/licensing layer enforces access.
- **Marketplace selling is Pro-only**; Starter can buy. **Per-download fee** of
  $10 applies when a Starter user exports their own agent.
- Enforcement of slots, model access, and sell rights lives in the licensing
  layer (Phase 12, `backend/app/licensing/`). The pre-built catalog ships the
  `min_tier` / `model_tier` metadata now so enforcement can hook in later.

### (Superseded) original two-SKU model

The sections below predate the 2026-06-01 revision. Pricing and gating are
replaced by the tier table above; retained for the reasoning/history only.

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

> **Status (2026-09):** neither app currently implements any of this. A full visual
> reset stripped both `frontend/` and `storefront/` back to unstyled semantic HTML —
> no Tailwind, no tokens, no motion layer — so the section below describes the intent
> for the rebuild, not what ships today. See the design-reset note in `CLAUDE.md`.

**Minimalistic but bold.** That phrase came from Kishore and it should be visible in every storefront screen.

Concretely:

- **Type-led.** Display weight: 56–72 px on the hero, ~18 px body. Variable font (Inter Variable or similar) so we get bold without shipping multiple weights.
- **Two-colour world.** A near-black canvas, a near-white text, one accent colour used sparingly (CTAs, active states). No gradient soup, no glassmorphism, no shadows.
- **Generous whitespace.** Hero sections breathe; product cards leave room around them; the marketplace grid uses wide gutters.
- **Hard edges.** Rounded corners on inputs only. Cards and buttons square or 4 px corners maximum. Hairline borders, no soft shadows.
- **One animation pattern.** Subtle fade-in on scroll, no parallax, no hover bounces. The product is serious; the motion should be too.
- **No stock illustrations.** Real screenshots, monochrome diagrams, or nothing. Stock 3D blobs and AI-generated mascots are out.

Reference points (visual language, not feature parity): Linear's marketing site, Vercel's pricing page, Stripe's docs, Rauno's portfolio.

The in-product UI should follow the same language and add a dark/light toggle. Whatever token layer the rebuild lands on can live in a shared `packages/ui/` if we extract one; until then it is duplicated per app, with the storefront treated as the source of truth.

## Phase build order (canonical)

Mirrors `CLAUDE.md` table. Reproduced here so this doc is self-contained.

| Phase | Scope |
|------:|-------|
| 0 | Repo scaffold |
| 1 | Infra (native Postgres+pgvector, Redis, Ollama, init SQL) |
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
| 16 | AI build-assistant — describe an agent/workflow in plain English, platform scaffolds it |
| 17 | MCP connectors — agents consume external MCP servers; expose built-in tools over MCP |
| 18 | Desktop packaging — signed + notarized macOS `.pkg` that installs and launches the local stack |

Note: Phases 16–18 were added 2026-06-01 from a competitive review (see "Competitive reference" below). They are post-v1 in spirit but 16 and 17 are close to current capability and worth pulling forward.

Note: LLM integration intentionally lands late (Phase 13). Phases 3–9 build against a stub provider that echoes deterministic responses so the UI and workflow runtime can be developed and tested without LLM dependencies. The first end-to-end "real intelligence" demo lands at the end of Phase 13.

## Competitive reference

Added 2026-06-01 after reviewing Gumloop's "best AI agent builders 2026" roundup (Gumloop, StackAI, ChatGPT Agent, n8n, Lindy AI, Relay.app, Cofounder, Zapier). These are the functionality patterns the market converges on, and where we stand. The point is direction, not feature parity — we are deliberately local-first and one-time-paid, which most of these are not.

| Capability the references share | Exemplar | Our status |
|---|---|---|
| Visual node/DAG builder | Gumloop, n8n, StackAI | Have (React Flow, Phase 8) |
| **Natural-language build assistant** ("describe it, it builds it") | Gumloop *Gummie*, Zapier *Copilot*, n8n AI Builder | **Missing → Phase 16** |
| Multi-LLM model choice (called the #1 buyer criterion) | all | Have (Ollama/OpenRouter/Anthropic/OpenAI/Gemini, Phase 13) |
| Integrations via **MCP** + SaaS connectors | Gumloop *guMCP*, Lindy 4,000+ | Partial (6 built-in tools) **→ Phase 17 for MCP** |
| Template / pre-built agent library | all (Data/Support/CRM agents) | Marketplace planned (Phase 11); not seeded |
| Triggers (cron, webhook, Slack, email) | Gumloop, Relay, Zapier | Have cron/webhook/manual (Phase 5); Slack/email future |
| Knowledge base / memory | Lindy | Have (pgvector per-agent, Phase 3) |
| Run history + insights/observability | n8n, Zapier | Have (runs + monitoring, Phase 9 + 15) |
| Agents shared org-wide, run like internal apps, RBAC | Gumloop | Out of scope v1 (single-user) |
| Usage/credit billing | most | We use license + marketplace instead |

Framing we adopt from the article: **workflows are deterministic pre-planned paths; agents decide which tools to use on the fly.** We model both already — keep that distinction explicit in UI copy and docs.

The two gaps closest to our current capability, and therefore pulled forward:

### Phase 16 — AI build-assistant

"Describe an agent in plain English; the platform scaffolds it." This is the single clearest differentiator the references share (Gummie, Copilot, n8n AI Builder) and we lack.

- Backend: a new endpoint (e.g. `POST /api/v1/assistant/draft-agent`) that calls the configured LLM with a structured-output prompt and returns a validated draft agent config (`name`, `role`, `goals`, `instructions`, `tools` chosen from the real registry, `llm_config`). Reuses the Phase 13 LLM layer and the tool registry as the allowed tool vocabulary. With `LLM_PROVIDER=stub`, returns a deterministic sample so the flow is testable offline.
- Frontend: a "Describe what this agent should do" input on the agents page that calls the endpoint and pre-fills the existing agent-builder form for the user to review/edit before saving. Never auto-creates without a confirm step.
- Later extension: draft whole workflows (nodes + edges), mirroring the agent draft.

### Phase 17 — MCP connectors

Match the market's connector direction (Gumloop's whole story is "proxy any MCP server") while staying local-first.

- Consume: a generic MCP-client tool in `app.tools` that connects to a user-configured MCP server (stdio or HTTP), lists its tools, and exposes them to agents through the existing tool-registry contract. Server endpoints configured per-install (env / settings), sandboxed like other tools.
- Expose: optionally surface our built-in tools (web_search, http_fetch, file_*, python_exec, sql_query) over an MCP endpoint so other MCP clients can drive them.
- Keep within the workspace/sandbox rules in `CLAUDE.md`; MCP servers are untrusted input.

### Phase 18 — Desktop packaging (macOS `.pkg`, laptops only)

The in-product `frontend/` ships as a downloadable Mac app. This is packaging + orchestration, not a rewrite — the stack is already local-first.

- **Runtime decision (v2, 2026-09-07):** the `.pkg` requires Homebrew as a prerequisite and installs a launcher that starts `postgresql@17` and `redis` as Homebrew services, bootstraps the database, and runs the backend under `uvicorn`. This supersedes the 2026-06-01 Docker-Desktop decision below — see the decision log. Truly self-contained bundling (shipping the Postgres and Redis binaries inside the `.app` so nothing external is required) remains the Phase 18b candidate.
- **Mac specifics that are mandatory, not optional:** Developer ID codesigning + Apple notarization (Gatekeeper blocks unsigned `.pkg`); Apple Silicon + Intel (universal build or two artifacts); first-launch Ollama model pull is multi-GB — surface a cloud-LLM option (OpenRouter/Gemini free tier) for users who don't want the local download.
- Distribution ties into licensing (Phase 12): the storefront serves the signed `.pkg` behind a download token. Only `.pkg` for now; no `.dmg`, no Windows/Linux installer yet.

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
- Windows / Linux desktop installers (macOS `.pkg` only for now — Phase 18).
- Shipping Postgres/Redis/Ollama binaries inside the `.app` so the installer needs no package manager (Phase 18 requires Homebrew; fully self-contained bundling is 18b).
- Team accounts / org-wide shared agents with RBAC (Gumloop-style) — still v2.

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
- **2026-06-01** — Replaced the two-SKU model (Basic $10 / Pro $25) with three tiers: Free (1 own agent or first-party agents, Ollama only), Starter $10 (3 own agents, buy-only marketplace, mid models, $10/export), Pro $30 (10 own agents, sell on marketplace, premium models incl. Claude/Opus 4.6). Reason: a free tier with first-party "pre-built agents" drives adoption; model access and agent-slot caps become the upgrade levers. Pre-built agents are the Free-tier centerpiece and ship as a first-party template catalog (see Phase 16/agent-templates).
- **2026-06-01** — Added Phases 16 (AI build-assistant), 17 (MCP connectors), 18 (macOS `.pkg` packaging) from a competitive review of the Gumloop "best AI agent builders 2026" roundup. Reason: the build-assistant and MCP connectors are the two functionality patterns every referenced tool shares that we lack, and both are close to current capability. Desktop packaging was promoted from "out of scope (Tauri/Electron)" because the product is now explicitly sold as a downloadable Mac app.
- **2026-06-01** — Desktop `.pkg` v1 will require Docker Desktop and ship a launcher rather than bundling a native runtime. Reason: audience is already Docker-comfortable; bundling Postgres+Redis+Ollama natively is a large lift better deferred to 18b. Tradeoff accepted: higher install friction for non-Docker users, mitigated by offering cloud LLM providers so no local model download is forced.
- **2026-09-07** — Removed Docker from the product entirely, reversing the 2026-06-01 desktop decision above and the Phase 1 Compose choice. PostgreSQL, Redis and Ollama now run as native OS services (Homebrew on macOS, systemd on Linux), the backend runs under `uvicorn`, and the compose files, Dockerfiles, entrypoint and nginx config were archived to `archive/` rather than deleted. Reason: the operator asked for it and Docker was buying us less than it cost — the backend was already run outside a container in dev, the two `app`-profile services were never real, and Docker Desktop was the single largest install-friction item for a paid one-time download. What replaced each piece: `scripts/install.sh` for `docker compose up`, `scripts/bootstrap-local.sh` for the `/docker-entrypoint-initdb.d` mount plus `alembic upgrade head` (which `backend/docker-entrypoint.sh` used to run), and `docs/self-hosting.md` for `infra/docker-compose.prod.yml`'s hardening — systemd confinement directives and a non-root service account in place of read-only rootfs, `cap_drop` and UID 10001. Tradeoffs accepted: the install is no longer one command on a fresh machine (it needs a package manager), and process isolation is now weaker than a container's, which matters most for `python_exec` — `docs/self-hosting.md` says to put the backend inside firejail/bubblewrap/gVisor where untrusted users can author agents.
- **2026-09-07** — Pinned PostgreSQL 17 rather than 16. Reason: the `pgvector` Homebrew formula hardcodes `postgresql@17`/`@18` as build dependencies and sets `PG_CONFIG` per dependency, so it cannot be built against an arbitrary Postgres by putting that version first on `PATH` — the original de-Docker plan assumed a `PATH` pin would work and it does not. 17 is the oldest version pgvector currently supports, so it is the least disruptive choice. Changing majors later means updating `scripts/install.sh`, `scripts/bootstrap-local.sh`, the `.pkg` launcher, and `frontend/src-tauri/src/lib.rs`'s `INFRA_SERVICES` together.
- **2026-05-27** — Marketplace commission set at 17%. Reason: Apple/Google take 30%, Gumroad takes 10% + $0.30, Stripe Connect needs ≥~3% to cover the platform's processing fees on the gross. 17% leaves ~13–14% margin after Stripe and gives creators a noticeably better split than the App Store.
