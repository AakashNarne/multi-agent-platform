# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository. Keep it accurate and short.

## Project

A self-hostable multi-agent platform sold as a paid one-time download, with a built-in two-sided marketplace for user-created agents and workflows. Local-first: the platform runs on the customer's machine as native services (no containers); the central servers run only the storefront, license validation, and marketplace transaction layer. Free / open-source dependencies only. Default LLM provider is Ollama (local); OpenRouter free-tier is the secondary option.

See `docs/roadmap.md` for the canonical business model, tier definitions, and marketplace mechanics.

## Stack

- Backend: Python 3.11, FastAPI, LangGraph, SQLAlchemy (async), Alembic, APScheduler, pydantic-settings, structlog, slowapi, prometheus-client.
- In-product frontend (`frontend/`): Next.js 14 (App Router), TypeScript (strict), Tailwind CSS, shadcn/ui, Zustand, TanStack Query, React Flow, Recharts, next-themes. Runs on the customer's machine; this is the UI the buyer interacts with after install.
- Storefront (`storefront/`): Next.js 14 (App Router), TypeScript (strict), Tailwind CSS, shadcn/ui, NextAuth.js, Stripe + Stripe Connect, Prisma (for storefront-only tables) or shared FastAPI API. Design direction: minimalistic but bold. Deployed publicly (Vercel free tier).
- Data: PostgreSQL 17 with pgvector, Redis 7.
- LLM: Ollama (local) and OpenRouter (free-tier).
- Embeddings: sentence-transformers (local, free).
- Orchestration: native OS services (Homebrew on macOS, systemd on Linux). `scripts/install.sh` installs and starts them; `scripts/bootstrap-local.sh` creates the database; `scripts/install-services.sh` adds login agents for the backend and UI so the whole stack is up at login (`docs/always-on.md`). See `docs/self-hosting.md` for server deployment.

## Repository layout

```
backend/     FastAPI app, agents, workflows, tools, memory, migrations
frontend/    Next.js 14 in-product UI (runs locally on the customer's machine)
storefront/  Next.js 14 public marketing + pricing + marketplace + checkout
infra/       Init SQL, desktop packaging, helper configs
scripts/     install.sh, bootstrap-local.sh, install-services.sh
design/      Token source of truth + generator (see THEME.md)
docs/        Architecture notes, roadmap, runbooks, self-hosting
archive/     Superseded Docker Compose setup, kept for reference only
```

Top-level files: `.env.example`, `README.md`, `CLAUDE.md`, `.gitignore`.

## Phases

Build is delivered in numbered phases (0 through 15). Each phase ends with a runnable checkpoint. Do not start phase N+1 until the operator says `next`. Output complete files; no partial diffs, no "... unchanged" placeholders.

| Phase | Scope |
|-------|-------|
| 0 | Repo scaffold, CLAUDE.md, env example |
| 1 | Local service stack: Postgres+pgvector, Redis, Ollama, init SQL |
| 2 | FastAPI skeleton, SQLAlchemy models (incl. users, licenses, listings, orders, payouts), Alembic |
| 3 | Agent runtime (LangGraph), tool registry, vector memory — LLM call stubbed |
| 4 | Multi-agent workflows, WebSocket streaming |
| 5 | Scheduler, webhook + cron triggers, conditional logic |
| 6 | In-product Next.js shell (`frontend/`), routing, theming, API client |
| 7 | Agent builder UI |
| 8 | Workflow builder UI (React Flow) |
| 9 | Monitoring dashboard |
| 10 | Storefront shell (`storefront/`) — landing + pricing + minimalist bold design |
| 11 | Storefront: marketplace catalog + cart + custom checkout |
| 12 | Billing: Stripe one-time, Stripe Connect for creator payouts, license-key issuance and validation |
| 13 | LLM integration: Ollama adapter, OpenRouter adapter (bring-your-own-key) — replaces the Phase 3 stub |
| 14 | Admin dashboard (manage plans, moderate listings, refunds) |
| 15 | Hardening: rate limiting, structured logging, metrics, sandboxing, production deployment |

## Commands

```
# Install and start the service tier, then create/migrate the database.
# Idempotent — safe to re-run.
scripts/install.sh

# Services only, once installed
brew services start postgresql@17 redis ollama

# Backend dev — see Dev environment note below
cd backend && uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Backend checks
cd backend && ruff check . && mypy app && pytest -q

# Single backend test / test file
cd backend && pytest tests/test_workflows_base.py -q
cd backend && pytest tests/test_workflows_base.py::test_cycle_detection -q

# New migration (never hand-edit an existing one — see Do not touch)
cd backend && alembic revision --autogenerate -m "description"
cd backend && alembic upgrade head

# In-product frontend dev (port 3000)
cd frontend && pnpm dev

# Storefront dev (port 3001)
cd storefront && pnpm dev

# Frontend / storefront checks
cd <dir> && pnpm lint && pnpm typecheck && pnpm build

# Verification build while `pnpm dev` is serving :3000 — a plain `pnpm build`
# overwrites the dev chunk manifest in .next and the running app goes unstyled.
cd frontend && NEXT_DIST_DIR=.next-check pnpm build

# Regenerate frontend/storefront API types from the running backend's OpenAPI doc
cd frontend && pnpm generate   # requires backend running at :8000 (override with OPENAPI_URL)

# Database bootstrap on its own (schema baseline + alembic upgrade head)
scripts/bootstrap-local.sh

# Run the backend and UI as macOS login agents (always on, no terminal).
# --uninstall removes them; see docs/always-on.md.
bash scripts/install-services.sh
```

### Dev environment note

Postgres (`postgresql@17`), Redis and Ollama run as Homebrew services on localhost; the FastAPI backend runs directly via `uvicorn` from `backend/`. `Settings` defaults in `app/core/config.py` already point at `localhost`, so `backend/.env` needs no `DATABASE_URL` / `REDIS_URL` / `OLLAMA_HOST` overrides on a standard install (they used to be required because the defaults were Docker service hostnames). The backend health endpoint is `/api/v1/health` (not `/health`). "Failed to load agents: Failed to fetch" in the frontend almost always means the backend isn't running — check `brew services list` too, since the backend needs Postgres up.

`pgvector` is pinned to `postgresql@17`: its Homebrew formula hardcodes which Postgres majors it builds against and sets `PG_CONFIG` per dependency, so it cannot be retargeted at another Postgres via `PATH`. Changing the Postgres major means changing it in `scripts/install.sh`, `scripts/bootstrap-local.sh`, `infra/desktop/AgentPlatform.app/Contents/MacOS/agent-platform`, and `frontend/src-tauri/src/lib.rs`'s `INFRA_SERVICES` together.

## Architecture

Request flow for a workflow run, spanning several backend modules that don't reveal their relationship from file listing alone:

1. **`app/api/v1/workflows.py`** validates the graph (`app/workflows/base.py`'s `WorkflowSpec.from_model(...).validate()` — checks node/edge references, DAG cycles, condition-DSL syntax) and creates a `Run` row, then hands off to **`app/workflows/runtime.py`**'s `WorkflowRuntime`.
2. `WorkflowRuntime` walks the DAG in topological order. For each node it evaluates edge conditions against a **scratchpad** (`app/workflows/scratchpad.py`, Redis-backed, keyed per run) and the run's `inputs`, then delegates the node's actual LLM turn to **`app/agents/runtime.py`**'s `AgentRuntime` (a LangGraph graph: think → call tools → respond, looping until no more tool calls).
3. Every step (node started/completed/skipped/failed, individual LLM messages, tool calls) is published as an `Event` through **`app/workflows/events.py`** (Redis pub/sub, channel `events:run:{run_id}`) — this is also what backs the `GET /api/v1/runs/{run_id}/events` WebSocket, which replays a `run.snapshot` + message history on connect, then live-tails.
4. `AgentRuntime` resolves its LLM provider per call via **`app/llm/factory.py`**, which merges env defaults (`Settings.llm_provider` and friends) with an agent's own `llm_config` dict — so a single install can mix providers (`stub`/`ollama`/`openrouter`/`anthropic`/`openai`/`gemini`/`groq`) per agent. `app/llm/base.py` defines the common `LLMProvider` protocol every adapter implements.
5. Tools an agent can call are registered in **`app/tools/`** and exposed via `app/tools/__init__.py`'s registry; `python_exec`/`file_read`/`file_write`/`sql_query` are jailed to `Settings.workspace_path` (see `app/core/config.py`'s `workspace_dir`). `python_exec` runs in a subprocess with a `sys.addaudithook`-based prelude (`app/core/sandbox.py`) blocking file opens outside the workspace — irremovable once registered, though C extensions/ctypes can still bypass it (true isolation needs firejail/gVisor in prod). `file_write` rejects symlink targets.
6. Long-term per-agent memory is pgvector-backed via **`app/memory/`** (`embedder.py` wraps sentence-transformers, `store.py` does the similarity search) — separate from the per-run scratchpad, which is ephemeral and Redis-only. `AgentRuntime` wires it in but keeps it opt-in: only agents with `memory_config.enabled: true` get a pre-run `MemoryStore.search()` (injected as an extra system message, top-`k` from `memory_config.k`, default 5) and a post-run write. That write is not a verbatim transcript dump — `_extract_memory_note()` makes one cheap extra LLM call per turn asking whether the exchange contains a durable fact (name, preference, ongoing project); only a match gets stored via `MemoryStore.add()`, one-off questions and small talk store nothing. Ephemeral template-preview runs never touch memory (no real `agents` row to key off). Agents with no `memory_config` (the default) behave exactly as before — no embedding calls, no latency cost.
7. **`app/scheduler/service.py`** (APScheduler) fires `cron`/`webhook` triggers (`app/models/trigger.py`, `app/api/v1/triggers.py`) which create runs the same way manual "run" clicks do.
8. **`app/api/v1/assistant.py`**'s `POST /assistant/draft-agent` turns a plain-English description into a draft `AgentCreate`-shaped payload (name/role/goals/instructions/tools/`llm_config.temperature`) — it tries the configured LLM first, falling back to a deterministic keyword-hint heuristic (`_TOOL_HINTS`, `_STYLE_HINTS`) when no LLM is configured or the response is unparseable, so the flow works offline on the `stub` provider. It intentionally never sets `max_tokens` — that stays off both the draft output and the frontend's LLM-settings UI since it's capped server-side by `MAX_TOKENS_CEILING` in `app/llm/factory.py` and isn't meant to be user-tunable.
9. A direct (non-workflow) agent chat turn — `POST /api/v1/agents/{id}/run` and the template-preview equivalent `POST /api/v1/agent-templates/{id}/try` — both funnel through **`app/agents/background.py`**'s `launch_agent_run()`: it 409s with `agent_busy` if that agent/template already has a `pending`/`running` `Run` (one in-flight run per agent, checked by `target_id` + status), else creates the `Run` row and fires `spawn_agent_run()`, an `asyncio.create_task` tracked in a module-level `_running_by_run_id` dict keyed by run id — that dict is what `POST /runs/{run_id}/cancel` looks up to call `.cancel()` on the live task (a 409 `run_not_cancellable` if the run isn't executing in *this* process, e.g. a stale row from a crashed prior process). The route returns immediately with an empty/pending `AgentRunResponse`; the browser gets the actual reply by subscribing to the same run-events WebSocket described in point 3. Because runs are in-process tasks, a backend restart (including every `--reload` reload) orphans any `pending`/`running` row — `app/main.py`'s lifespan sweeps those to `failed` ("interrupted by backend restart") on startup, and `background.py`'s own unexpected-exception path does the same for a run that dies mid-flight, so a stuck row can never permanently trip the one-run-per-agent guard. Providers that expose an async `stream()` method (currently only `openai_provider.py`; detected via `getattr(provider, "stream", None)` in `AgentRuntime._build_graph`) get their `think()` step emitted as `message.delta` events chunk-by-chunk instead of one `complete()` call; a tool call that fails is retried exactly once before its failure is reported back to the model.

Cross-cutting: **`app/licensing/keys.py`** centralizes license-key validation (never reimplement elsewhere — see Do not touch). **`app/billing/`** holds Stripe integration (`stripe_service.py`) and marketplace fee math (`fees.py`, all cents, see Stripe convention below). **`app/monitoring/stats.py`** aggregates run/token stats for the dashboard; Prometheus metrics are separate (`app/api/v1/metrics.py`, `prometheus-client`).

On the frontend (`frontend/src/`), `components/agents/agent-form.tsx` renders the tool checklist with each tool's backend-supplied `description` (not just its raw name) and a structured "AI settings" panel (provider/model/temperature) that reads and writes the same `llm_config` JSON object underneath — a raw-JSON `<details>` fallback stays available for keys the structured panel doesn't expose (e.g. `max_tokens`, deliberately omitted from the structured UI). The workflow builder (`components/workflows/builder.tsx`) is the most structurally involved surface: it holds React Flow canvas state, a per-node form-state map, dirty-tracking against a last-saved snapshot, and a `run-state.ts` reducer that derives node statuses/outputs purely from the accumulated WebSocket event log (`lib/api/hooks.ts`'s `useRunEventStream`) — so a page refresh mid-run or a reconnect still reconstructs full state from the server-replayed snapshot rather than local state. `components/workflows/translate.ts` is the one place that converts between the backend's `WorkflowDefinition` JSON and React Flow's node/edge shapes (including resolving edges through user-renamed node IDs) — go there first for any node/edge shape bug.

Every in-product screen is composed from the **panel vocabulary** in `components/panel/` (barrel: `components/panel/index.ts`), not from cards. Build new UI out of these rather than inventing a surface: `Pane` (hairline frame + 24px title bar; its body is a flex column that ends in a `Blanking` plate, so a short pane reads as finished rather than empty — pass `blank={false}` only where the body owns its own vertical space), `Split` (draggable two-pane layout, ratio persisted per `storageKey`), `DataTable`, `Readout`/`ReadoutGroup`, `Tape`/`TapeRow` (append-only log with a tail that stops chasing when you scroll up), `StatusMark`/`StatusReadout` (the one status indicator — a 6px square in the `--state-*` roles, deliberately not a round light), `ToolButton`/`Segmented` (title-bar controls; `components/ui/button` is sized for a form and does not fit a 24px bar), `Meter`, and `Sparkline`. `components/ui/*` stays for form controls and dialogs only.

Above that sits the **route vocabulary** in `components/panel/route.tsx`, which is how a whole screen is laid out. Every scrolling route is a `RouteShell` (a min-height flex column on a hairline field, ending in a band-coloured tail that carries a `Blanking` plate so the bottom of a short page reads as a finished panel) opening on a `Fold` (`components/panel/fold.tsx`) and then holding `Band`s — content-height sections with an optional 24px title bar — and `BandRow`s, which place two to four bands side by side from a closed preset set (`1-1`, `1-1-1`, `1-1-1-1`, `2-1`, `1-2`, `3-2`) and collapse to one column below `lg`. Routes scroll the document; they are **not** `h-full` viewport panes. `/workflows/[id]` is the one exception — React Flow needs a fixed viewport. Everything below the fold is wrapped in `Reveal`, which binds its scroll arrival to the real scrolling ancestor (the shell is `overflow-hidden`, so anime's default window root never fires) and plays once.

The **fold** is where a route states its answer: a `Headline` in the largest type the app has, carrying a real sentence about THIS install ("Everything is idle", "2 of 7 tools are in use") and never the route's own name, over the route's centrepiece, with hairline-separated figures beneath it and one primary action that is the route's verb. A page whose largest type restates the nav item the operator just clicked has spent its loudest element on nothing.

Each route owns one hue from the categorical chart ramp (`/` 1 · `/agents` and `/library` 2 · `/workflows` 3 · `/runs` and `/insights` 4 · `/tools` and `/schedules` 5), spent on its headline and its centrepiece only. The **centrepiece** is one large, permanently-moving, data-driven object per route, and there are two primitives because there are two kinds of axis. `MarkField` (`components/panel/markfield.tsx`) is one canvas engine with two projections: `dial` wraps the columns around a circle, for a period that CLOSES (24 hours, 7 days as a week) — drawing a wrapping period as a straight line puts a cliff at the seam that belongs to the drawing, not the data; `grid` runs left to right, for an axis that does NOT close, which covers both a set (agents, tools, workflows) and a bounded time window (the last 6 hours, 32 buckets). Bending an axis that does not close into a circle implies a cycle that does not exist, which is the same lie in reverse. `Matrix` draws a boolean relation grid (with an optional `trail` bar carrying each row's magnitude) where the thing to show is a relation rather than a magnitude over an axis. Pass `fit="cover"` on a `Fold` holding a grid and leave the default `square` for a dial: a square box taller than the fold crops its own bottom edge, and a grid's columns grow from exactly that edge.

Three rules the fields are built on. Density is derived, not configured — sub-columns per category and (for a grid) rows are computed from the measured size so the lattice comes out square at ~110 marks across, whatever the data happens to contain. Magnitudes are never lifted onto a tall floor; a floor that puts every column at half height buys legibility for the quietest bar and spends the silhouette, which is the only thing a figure of that size is read by, so a zero gets a one-mark base and nothing more. And a column takes the failure hue only when failure was the MAJORITY of what happened in it — colouring every bucket that contains one failure makes a healthy install look like a red wall. Everything a field encodes is also printed as text beside it (`InstrumentReadout`, or the fold's figures), which is what lets the canvas itself be `aria-hidden`.

Two standing rules that came out of building it. **No route may be mostly empty, and the fix is real content, not texture** — every aggregate summary renders unconditionally as its own band rather than as a placeholder for an unselected detail pane, and every list/detail pair defaults its selection to the first row instead of showing "select an X" over 700px. **`flex: 1 1 0%` inside an auto-height flex column collapses to zero height**, silently clipping any `overflow-auto` scroller inside it; either give the container a definite height or make the content content-height and cap it with `max-h` + `overflow-auto` on the band body. That bug shows up as table rows rendering blank or half-cut, and it is a layout bug, not a data problem.

Motion is centralised the same way. Never write a literal `duration`, `ease`, or `delay` inside an anime.js call — ESLint's `no-restricted-syntax` rejects it. Durations come from `tier(name)`/`tierWith(name, ease)` (`lib/motion/tiers.ts`), stagger delays from `staggerDelay`/`staggered` (`lib/motion/stagger.ts`), and named orchestrations live in `lib/motion/sequences.ts`. All of it resolves through the `--motion-*` custom properties, so the user's motion level and the OS reduced-motion preference collapse every animation through one mechanism — including the delays, which is why a literal `delay` is banned. Construct anime.js objects inside `scope.add()` (StrictMode). Three traps the signature moments hit. **Never animate `transform` on an element whose POSITION already comes from one** — the dialog is centred by `-translate-x-1/2 -translate-y-1/2` and a React Flow node is placed by an inline `translate()`, so an anime `scale`/`y` overwrites the placement and the thing jumps to a corner; animate Tailwind's own `--tw-scale-*` / `--tw-translate-y` custom properties instead (percentages, so the centring maths still works), or animate opacity only. **A mount effect only fires on the open if the component actually mounts on the open** — Radix wraps each portal child in a Presence, but the component that renders `<DialogContent>` lives as long as the screen does, which is why the animated surface is its own component inside the portal. **A hidden document skips an entrance entirely**: anime pauses its engine in a background tab and the browser suspends rAF there, so an entrance started while hidden applies its from-state (`opacity: 0`) and holds it — the same reason any browser-based visual check of this app is worthless unless Chrome is frontmost. Note that `prefers-reduced-motion: reduce` at the OS level caps every level to zero by design: an app that animates when the OS asked for calm is the bug, not the reverse.

The storefront (`storefront/`) and in-product frontend (`frontend/`) are separate Next.js apps with separate `package.json`s and no shared component code; both call the same FastAPI backend.

## Conventions

- Python: type hints on every public function. Ruff + mypy must pass. Async SQLAlchemy throughout. One Pydantic request schema and one response schema per API route. Settings via `pydantic-settings`, loaded from `.env`.
- TypeScript: `strict` on, no `any`, no `// @ts-ignore`. Types for API I/O generated from FastAPI's OpenAPI document.
- Comments: only where logic is non-obvious. Do not narrate code.
- Migrations: never edit a committed Alembic revision; add a new one.
- Tests: each backend route has at least one test; each agent tool has a unit test.
- Logging: structlog JSON in production, pretty in development. Never log secrets or full prompts at INFO.
- Errors: FastAPI exception handlers return a uniform `{detail, code}` shape.
- Imports: absolute within `app.*` (backend), absolute from `@/` (frontend, storefront).
- Pre-commit (optional, not required to land): ruff format + ruff check + mypy.
- Stripe: all amounts in the smallest currency unit (cents). All Stripe IDs prefixed by their kind (`cus_`, `sub_`, `pi_`, `acct_`) — never strip the prefix.

## Do not touch

- `infra/postgres/init/*.sql` — schema baseline; change via Alembic migrations only.
- `backend/alembic/versions/*` — never rewrite existing revisions.
- `frontend/src/lib/api/generated/*` — generated from OpenAPI; regenerate, do not hand-edit.
- `storefront/src/lib/api/generated/*` — generated from OpenAPI; regenerate, do not hand-edit.
- `archive/` — the superseded Docker Compose setup (compose files, Dockerfiles, entrypoint, nginx conf) and `archive/docker-compose.prod.yml.old`. Kept as reference only: do not resurrect them, do not reintroduce Docker to the product, and do not create a new compose file at repo root. `docs/self-hosting.md` is the canonical hardened production story now (systemd confinement, non-root service account, reverse proxy, resource limits).
- Default ports without updating `.env.example`, README, and any compose file that references them.
- Stripe webhook signature verification logic — never disable signature checks even temporarily; tests use Stripe's test fixtures.
- License-key validation logic — must remain centralised in `backend/app/licensing/`.
- Anything key-related — `frontend/.env.local`, `frontend/src/lib/env.ts`, `frontend/src/lib/api/client.ts` (the `NEXT_PUBLIC_API_KEY` / Authorization plumbing), backend `Settings.api_key`, and per-provider `api_key` handling in `backend/app/llm/` — never modify unless the operator explicitly asks for a key-related change.
- The agents loading path — `GET /api/v1/agents`, `useAgents()` in `frontend/src/lib/api/hooks.ts`, and the pages/components that render the agent lists — do not refactor or "clean up" this path as a side effect of other work; it must stay working at all times. Note that editing any backend file restarts `uvicorn --reload`, and every restart is a brief window where the frontend shows "Failed to load agents: Failed to fetch" — batch backend edits and re-verify the frontend afterwards instead of leaving it mid-restart.
- Working UI surfaces — do not restructure existing UI (layout, dialog structure, styling) beyond the specific change the operator asked for, and check new elements against globally-positioned ones (e.g. `DialogContent`'s absolute close button at `right-4 top-4`) before calling a UI change done.

## Glossary

- Agent: a configured LLM with role, goals, instructions, tools, memory, and LLM settings. Persisted in `agents` table.
- Workflow: a DAG of agents with edges that may carry conditional logic. Persisted in `workflows`.
- Run: one execution of an agent or workflow. Persisted in `runs`; emits `messages` and token usage.
- Message: a single turn in a run (system / user / assistant / tool). Persisted in `messages`.
- Memory: long-term vector store per agent, backed by pgvector and local sentence-transformers embeddings.
- Tool: a callable exposed to an agent (web_search, http_fetch, file_read, file_write, python_exec, sql_query). Registered in `app.tools`.
- Trigger: what starts a workflow run — `cron`, `webhook`, or `manual`.
- Scratchpad: short-lived shared state for a workflow run, kept in Redis.
- Provider: an LLM backend — `stub` (deterministic, no network, used in tests), `ollama`, `openrouter`, `anthropic`, `openai`, `gemini`, or `groq` (see `app/llm/factory.py`).
- Workspace dir: sandbox directory for file tools; nothing outside it is reachable.
- License: a record on the central storefront that authorises a specific install to run with Basic or Pro features. Validated on first launch and periodically.
- Listing: a marketplace SKU created by a Pro-tier user, representing an agent or workflow template available for sale.
- Order: a paid transaction on the storefront. Either a license purchase or a marketplace purchase.
- Payout: a creator's outstanding balance from marketplace sales, settled via Stripe Connect.

## Out of scope

Anything not in the phase list is future work. Examples: hosted SaaS, team accounts, agent versioning, reviews/ratings, refund automation, multi-region deploy. If something feels missing, write it into `docs/roadmap.md` instead of building it.
