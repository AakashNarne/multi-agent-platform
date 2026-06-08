# Multi-Agent Platform

A multi-agent platform sold as a paid one-time download, with a two-sided marketplace for user-created agents and workflows. The product runs locally on the customer's machine (Docker Compose, local Ollama for LLM inference); the storefront, license validation, and marketplace transaction layer run centrally.

See `docs/roadmap.md` for the business model, tier definitions, marketplace mechanics, and design direction.

## Status

This repository is being built phase by phase. Each phase ends with a runnable checkpoint. The current phase is **Phase 2 — Backend skeleton + models**.

| Phase | Description | Status |
|------:|-------------|--------|
| 0 | Repo scaffold, CLAUDE.md, env example | done |
| 1 | Docker Compose, Postgres+pgvector, Redis, Ollama, init SQL | done |
| 2 | FastAPI skeleton, SQLAlchemy models (incl. users, licenses, listings, orders, payouts), Alembic | next |
| 3 | Agent runtime (LangGraph), tool registry, vector memory — LLM call stubbed | pending |
| 4 | Multi-agent workflows, WebSocket streaming | pending |
| 5 | Scheduler + webhook/cron triggers + conditional logic | pending |
| 6 | In-product Next.js shell (`frontend/`) | pending |
| 7 | Agent builder UI | pending |
| 8 | Workflow builder UI (React Flow) | pending |
| 9 | Monitoring dashboard | pending |
| 10 | Storefront shell (`storefront/`) — landing + pricing + minimalist bold design | pending |
| 11 | Storefront: marketplace catalog + cart + custom checkout | pending |
| 12 | Billing: Stripe one-time, Stripe Connect, license-key issuance and validation | pending |
| 13 | LLM integration: Ollama + OpenRouter adapters (replaces Phase 3 stub) | pending |
| 14 | Admin dashboard | pending |
| 15 | Hardening: rate limiting, metrics, sandboxing, prod compose | done |

## Prerequisites

- Docker Desktop or Docker Engine 24+ with Compose v2.
- 8 GB RAM minimum for the full stack (Ollama with a small model needs ~4 GB).
- Optional for local dev outside containers: Python 3.11, Node 20+, pnpm 9+.
- A Stripe account (free) for Phases 11–12. Test-mode keys only until launch.

Works on macOS, Linux, and Windows (WSL2 recommended for Windows).

## Layout

```
backend/     FastAPI app (added in Phase 2)
frontend/    Next.js in-product UI (added in Phase 6)
storefront/  Next.js public marketing + marketplace (added in Phase 10)
infra/       Init SQL, compose overrides
docs/        Architecture notes, roadmap, runbooks
docker-compose.yml
.env.example
CLAUDE.md    Conventions and glossary
```

## Getting started

```bash
git clone <this repo>
cd multi-agent-platform
cp .env.example .env
```

Edit `.env` and set `API_KEY` (and `NEXT_PUBLIC_API_KEY` to the same value) to a long random string. Stripe keys are not needed until Phase 11; defaults are fine for earlier phases.

To bring up infra (Phase 1 onward):

```bash
docker compose up -d postgres redis ollama
docker compose ps   # all three should be healthy
```

## How phases progress

Each phase is delivered as a set of complete files. After a phase, run its checkpoint command (shown at the end of the phase). When the checkpoint passes, the next phase can begin. Standard verifications:

- Backend phases: `cd backend && ruff check . && mypy app && pytest -q`
- Frontend / storefront phases: `cd <dir> && pnpm lint && pnpm typecheck && pnpm build`
- Infra phases: `docker compose config && docker compose up -d <services>`

## Configuration

All configuration is in `.env`. See `.env.example` for the full list with comments. Categories:

- App: `ENVIRONMENT`, `LOG_LEVEL`, ports, `API_KEY`.
- Database: `DATABASE_URL`, `DATABASE_URL_SYNC` (Alembic).
- Redis: `REDIS_URL`.
- LLM: `LLM_PROVIDER`, `OLLAMA_MODEL`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`.
- Embeddings: `EMBEDDING_MODEL`, `EMBEDDING_DIM`.
- Auth (NextAuth, from Phase 12): `NEXTAUTH_SECRET`, `NEXTAUTH_URL`.
- Stripe (from Phase 12): `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_CONNECT_CLIENT_ID`.
- Sandbox: `WORKSPACE_DIR`, `PYTHON_EXEC_TIMEOUT_SECONDS`, `PYTHON_EXEC_MAX_MEMORY_MB`.

## License

To be added in Phase 15. The codebase itself will be permissive open-source (MIT or Apache-2.0); the paid SKU is the convenience installer, premium templates, marketplace-listing rights, and updates.

## Phase 15: Production hardening

### What was added

| Area | Detail |
|------|--------|
| Rate limiting | slowapi — 60/min default; 10/min on  and ; 30/min on . 429 returns . |
| Prometheus metrics |  (text format). Counters: , , , , . Histogram: . |
| Structured logging | Redaction processor masks , , , , , , . Truncates // to 200 chars at INFO. |
| Tool sandbox |  enforces workspace jail + symlink checks for /.  uses  (non-bypassable in CPython) to block writes outside workspace and reads of . |
| Production compose |  overlay: removes Postgres/Redis exposed ports, read-only backend FS, tmpfs , non-root UID 10001, resource limits, nginx reverse proxy. |
| Nginx | : edge rate limiting, blocks  from public access, WebSocket proxying for workflow streaming. |

### Prod deploy commands



### Prometheus scrape config snippet


