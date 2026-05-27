# CLAUDE.md

Working notes for any Claude/LLM agent contributing to this repo. Keep this file accurate and short.

## Project

A self-hostable multi-agent platform sold as a paid one-time download, with a built-in two-sided marketplace for user-created agents and workflows. Local-first: the platform runs on the customer's machine via Docker Compose; the central servers run only the storefront, license validation, and marketplace transaction layer. Free / open-source dependencies only. Default LLM provider is Ollama (local); OpenRouter free-tier is the secondary option.

See `docs/roadmap.md` for the canonical business model, tier definitions, and marketplace mechanics.

## Stack

- Backend: Python 3.11, FastAPI, LangGraph, SQLAlchemy (async), Alembic, APScheduler, pydantic-settings, structlog, slowapi, prometheus-client.
- In-product frontend (`frontend/`): Next.js 14 (App Router), TypeScript (strict), Tailwind CSS, shadcn/ui, Zustand, TanStack Query, React Flow, Recharts, next-themes. Runs on the customer's machine; this is the UI the buyer interacts with after install.
- Storefront (`storefront/`): Next.js 14 (App Router), TypeScript (strict), Tailwind CSS, shadcn/ui, NextAuth.js, Stripe + Stripe Connect, Prisma (for storefront-only tables) or shared FastAPI API. Design direction: minimalistic but bold. Deployed publicly (Vercel free tier).
- Data: PostgreSQL 16 with pgvector, Redis 7.
- LLM: Ollama (local) and OpenRouter (free-tier).
- Embeddings: sentence-transformers (local, free).
- Orchestration: Docker Compose for local dev and self-hosting.

## Repository layout

```
backend/     FastAPI app, agents, workflows, tools, memory, migrations
frontend/    Next.js 14 in-product UI (runs locally on the customer's machine)
storefront/  Next.js 14 public marketing + pricing + marketplace + checkout
infra/       Init SQL, compose overrides, helper configs
docs/        Architecture notes, roadmap, runbooks
```

Top-level files: `docker-compose.yml`, `.env.example`, `README.md`, `CLAUDE.md`, `.gitignore`.

## Phases

Build is delivered in numbered phases (0 through 15). Each phase ends with a runnable checkpoint. Do not start phase N+1 until the operator says `next`. Output complete files; no partial diffs, no "... unchanged" placeholders.

| Phase | Scope |
|-------|-------|
| 0 | Repo scaffold, CLAUDE.md, env example |
| 1 | Docker Compose, Postgres+pgvector, Redis, Ollama, init SQL |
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
| 15 | Hardening: rate limiting, structured logging, metrics, sandboxing, prod compose |

## Commands

Phase-specific commands appear in each phase's checkpoint. Common ones:

```
# Bring up infra only
docker compose up -d postgres redis ollama

# Backend dev
cd backend && uvicorn app.main:app --reload

# Backend checks
cd backend && ruff check . && mypy app && pytest -q

# Migrations
cd backend && alembic upgrade head

# In-product frontend dev
cd frontend && pnpm dev

# Storefront dev
cd storefront && pnpm dev

# Frontend / storefront checks
cd <dir> && pnpm lint && pnpm typecheck && pnpm build

# Full stack
docker compose up -d
```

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
- `docker-compose.yml` service names, network names, and volume names — referenced by other configs and docs.
- Default ports without updating `.env.example`, README, and any compose file that references them.
- Stripe webhook signature verification logic — never disable signature checks even temporarily; tests use Stripe's test fixtures.
- License-key validation logic — must remain centralised in `backend/app/licensing/`.

## Glossary

- Agent: a configured LLM with role, goals, instructions, tools, memory, and LLM settings. Persisted in `agents` table.
- Workflow: a DAG of agents with edges that may carry conditional logic. Persisted in `workflows`.
- Run: one execution of an agent or workflow. Persisted in `runs`; emits `messages` and token usage.
- Message: a single turn in a run (system / user / assistant / tool). Persisted in `messages`.
- Memory: long-term vector store per agent, backed by pgvector and local sentence-transformers embeddings.
- Tool: a callable exposed to an agent (web_search, http_fetch, file_read, file_write, python_exec, sql_query). Registered in `app.tools`.
- Trigger: what starts a workflow run — `cron`, `webhook`, or `manual`.
- Scratchpad: short-lived shared state for a workflow run, kept in Redis.
- Provider: an LLM backend (`ollama` or `openrouter`).
- Workspace dir: sandbox directory for file tools; nothing outside it is reachable.
- License: a record on the central storefront that authorises a specific install to run with Basic or Pro features. Validated on first launch and periodically.
- Listing: a marketplace SKU created by a Pro-tier user, representing an agent or workflow template available for sale.
- Order: a paid transaction on the storefront. Either a license purchase or a marketplace purchase.
- Payout: a creator's outstanding balance from marketplace sales, settled via Stripe Connect.

## Out of scope

Anything not in the phase list is future work. Examples: hosted SaaS, team accounts, agent versioning, reviews/ratings, refund automation, multi-region deploy. If something feels missing, write it into `docs/roadmap.md` instead of building it.
