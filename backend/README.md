# Backend

FastAPI app for the multi-agent platform. Python 3.11.

## Local dev

PostgreSQL 17 (with pgvector), Redis and Ollama run as native services on
localhost. From the repo root:

```bash
scripts/install.sh          # brew services + deps + database bootstrap
```

Then, from this directory:

```bash
uv sync                     # or: python -m venv .venv && .venv/bin/pip install -e ".[dev]"
```

The settings defaults in `app/core/config.py` already point at localhost, so no
`.env` overrides are needed for a standard local install:

```
DATABASE_URL=postgresql+asyncpg://platform:platform@localhost:5432/platform
DATABASE_URL_SYNC=postgresql+psycopg://platform:platform@localhost:5432/platform
REDIS_URL=redis://localhost:6379/0
OLLAMA_HOST=http://localhost:11434
```

## Run

```bash
# Apply migrations (creates the business tables on top of the init SQL baseline).
# scripts/bootstrap-local.sh already does this; run it by hand after pulling a
# branch that adds a migration.
alembic upgrade head

# Start the API
uvicorn app.main:app --reload --port 8000

# Smoke test
curl http://localhost:8000/api/v1/health
```

Interactive docs at http://localhost:8000/docs.

## Checks

```bash
ruff check .
mypy app
pytest -q
```

All three must pass before a phase is considered done.

## Layout

```
app/
  main.py              FastAPI app factory + lifespan
  core/
    config.py          pydantic-settings, loaded from ../.env
    db.py              async SQLAlchemy engine + session factory
    redis.py           async redis client
    logging.py         structlog config
    errors.py          AppError + FastAPI exception handlers
  api/
    deps.py            common deps (auth, db session)
    v1/
      router.py        v1 router aggregator
      health.py        GET /api/v1/health
  models/              SQLAlchemy 2.0 declarative models
  schemas/             Pydantic request/response models
alembic/               migrations; 0001 adds business tables to init SQL baseline
tests/                 pytest + httpx async client
```

## Migrations

The init SQL in `infra/postgres/init/` is the schema baseline (agents, workflows, runs, messages, memories, tools). Alembic adds business tables on top and is the source of truth for every schema change after that.

To create a new migration:

```bash
alembic revision -m "describe change"
# edit the new file in alembic/versions/, then:
alembic upgrade head
```

Autogenerate (`alembic revision --autogenerate -m "..."`) is also supported; baseline tables are excluded via `include_object` in `alembic/env.py`.
