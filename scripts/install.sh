#!/usr/bin/env bash
#
# One-shot local install: Homebrew services, Python deps, database bootstrap.
#
# This is the replacement for `docker compose up`. The platform no longer ships
# containers; PostgreSQL, Redis and Ollama run as native Homebrew services and
# the backend runs directly under uvicorn.
#
# Idempotent: safe to re-run. Never drops data.
#
# Usage:  scripts/install.sh
# Env:    SKIP_OLLAMA=1   install/start Postgres and Redis only
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Homebrew is the only supported installer for the service tier. Finder- and
# launchd-launched processes inherit a minimal PATH that omits both prefixes,
# so resolve the binary by path rather than trusting PATH.
BREW=""
for candidate in /opt/homebrew/bin/brew /usr/local/bin/brew "$(command -v brew 2>/dev/null || true)"; do
  if [ -n "$candidate" ] && [ -x "$candidate" ]; then BREW="$candidate"; break; fi
done
if [ -z "$BREW" ]; then
  echo "error: Homebrew not found. Install it first: https://brew.sh" >&2
  exit 1
fi

# postgresql@17 is pinned deliberately. The pgvector formula hardcodes its
# supported Postgres versions as build dependencies and sets PG_CONFIG per
# dependency, so it cannot be pointed at an arbitrary Postgres via PATH — the
# app's Postgres must be one of the versions pgvector already builds against.
FORMULAE=(postgresql@17 pgvector redis)
[ "${SKIP_OLLAMA:-}" = "1" ] || FORMULAE+=(ollama)

echo "==> Homebrew formulae"
for formula in "${FORMULAE[@]}"; do
  if "$BREW" list --formula "$formula" >/dev/null 2>&1; then
    echo "    $formula already installed"
  else
    echo "    installing $formula"
    "$BREW" install "$formula"
  fi
done

echo "==> Homebrew services"
SERVICES=(postgresql@17 redis)
[ "${SKIP_OLLAMA:-}" = "1" ] || SERVICES+=(ollama)
for service in "${SERVICES[@]}"; do
  "$BREW" services start "$service" >/dev/null
  echo "    $service started"
done

# brew services returns before the server is accepting connections; the
# database bootstrap below fails confusingly if we race it.
echo "==> Waiting for PostgreSQL on 5432"
PGBIN="$("$BREW" --prefix postgresql@17)/bin"
for _ in $(seq 1 30); do
  if "$PGBIN/pg_isready" -h localhost -p 5432 -q; then break; fi
  sleep 1
done
if ! "$PGBIN/pg_isready" -h localhost -p 5432 -q; then
  echo "error: PostgreSQL did not come up on localhost:5432." >&2
  echo "       Check: brew services list; tail \$($BREW --prefix)/var/log/postgresql@17.log" >&2
  exit 1
fi

echo "==> Backend dependencies"
cd "$REPO_ROOT/backend"
# --extra dev is not optional here: ruff, mypy and pytest live in the `dev`
# optional-dependency extra, and a bare `uv sync` would uninstall them.
if command -v uv >/dev/null 2>&1; then
  uv sync --extra dev
elif [ -x .venv/bin/pip ]; then
  .venv/bin/pip install -e ".[dev]"
else
  echo "error: neither uv nor backend/.venv found." >&2
  echo "       Install uv: https://docs.astral.sh/uv/getting-started/installation/" >&2
  exit 1
fi

echo "==> Database"
"$REPO_ROOT/scripts/bootstrap-local.sh"

cat <<'DONE'

Install complete.

  Backend:    cd backend && uvicorn app.main:app --reload --port 8000
  Frontend:   cd frontend && pnpm install && pnpm dev      # :3000
  Storefront: cd storefront && pnpm install && pnpm dev    # :3001

Health check: curl http://localhost:8000/api/v1/health
DONE
