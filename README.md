# Multi-Agent Platform

A multi-agent platform sold as a paid one-time download, with a two-sided marketplace for user-created agents and workflows. The product runs locally on the customer's machine (native PostgreSQL, Redis and Ollama services; no containers); the storefront, license validation, and marketplace transaction layer run centrally.

See `docs/roadmap.md` for the business model, tier definitions, marketplace mechanics, and design direction.

## Status

This repository is being built phase by phase. Each phase ends with a runnable checkpoint. The current phase is **Phase 2 — Backend skeleton + models**.

| Phase | Description | Status |
|------:|-------------|--------|
| 0 | Repo scaffold, CLAUDE.md, env example | done |
| 1 | Local service stack: Postgres+pgvector, Redis, Ollama, init SQL | done |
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
| 15 | Hardening: rate limiting, metrics, sandboxing, production deployment | done |

## Prerequisites

- Homebrew (macOS) or your distro's package manager, for PostgreSQL 17 + pgvector, Redis 7, and Ollama.
- Python 3.11+ and [uv](https://docs.astral.sh/uv/), Node 20+, pnpm 9+.
- 8 GB RAM minimum for the full stack (Ollama with a small model needs ~4 GB).
- A Stripe account (free) for Phases 11–12. Test-mode keys only until launch.

Works on macOS and Linux. `scripts/install.sh` automates the macOS path; on Linux install
the equivalent distro packages and then run `scripts/bootstrap-local.sh`.

## Layout

```
backend/     FastAPI app (added in Phase 2)
frontend/    Next.js in-product UI (added in Phase 6)
storefront/  Next.js public marketing + marketplace (added in Phase 10)
infra/       Init SQL, desktop packaging
scripts/     install.sh, bootstrap-local.sh, install-services.sh
docs/        Architecture notes, roadmap, runbooks, self-hosting
archive/     Superseded Docker Compose setup, kept for reference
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

Then install the service tier and create the database:

```bash
scripts/install.sh
```

That installs `postgresql@17`, `pgvector`, `redis` and `ollama` via Homebrew, starts
them, syncs the backend's Python dependencies, and runs `scripts/bootstrap-local.sh`
(schema baseline + `alembic upgrade head`). It is idempotent — re-run it any time.

Check the services:

```bash
brew services list                    # postgresql@17, redis, ollama running
curl http://localhost:8000/api/v1/health
```

To have the stack start itself at login and stay up — no terminal, no app to open:

```bash
bash scripts/install-services.sh
```

That adds login agents for the API server and the in-product UI, the two pieces
Homebrew has no formula for. See [`docs/always-on.md`](docs/always-on.md) for what
it writes, how to restart after a code change, and how to remove it.

For a server deployment (systemd units, reverse proxy, TLS, resource limits), see
[`docs/self-hosting.md`](docs/self-hosting.md).

## How phases progress

Each phase is delivered as a set of complete files. After a phase, run its checkpoint command (shown at the end of the phase). When the checkpoint passes, the next phase can begin. Standard verifications:

- Backend phases: `cd backend && ruff check . && mypy app && pytest -q`
- Frontend / storefront phases: `cd <dir> && pnpm lint && pnpm typecheck && pnpm build`
- Infra phases: `scripts/install.sh` then `brew services list`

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


