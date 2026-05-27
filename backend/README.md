# Backend

FastAPI app for the multi-agent platform. Python 3.11.

## Local dev (against Docker infra)

```bash
# from repo root, bring up infra
docker compose up -d postgres redis ollama

# from this directory
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
```

If running the backend outside Docker, set in `../.env`:

```
DATABASE_URL=postgresql+asyncpg://platform:platform@localhost:5432/platform
DATABASE_URL_SYNC=postgresql+psycopg://platform:platform@localhost:5432/platform
REDIS_URL=redis://localhost:6379/0
OLLAMA_HOST=http://localhost:11434
```

(Inside Docker the hostnames are `postgres`, `redis`, `ollama` instead of `localhost`.)

## Run

```bash
# Apply migrations (creates the business tables on top of the init SQL baseline)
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
