#!/usr/bin/env bash
#
# Create and populate the local Postgres database for the platform.
#
# This replaces what Docker Compose used to do implicitly: the official
# Postgres image ran infra/postgres/init/*.sql once, on first container boot,
# via the /docker-entrypoint-initdb.d mount. Nothing else runs those files, and
# backend/alembic/env.py deliberately EXCLUDES the six tables they create
# (BASELINE_TABLES) from autogenerate — so if this script is skipped, the
# backend starts against a database with no `agents` table and the failure
# looks like an application bug rather than a missing bootstrap.
#
# Idempotent: safe to re-run. Does not drop anything.
#
# Usage:  scripts/bootstrap-local.sh
# Env:    PGBIN, DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

PGBIN="${PGBIN:-$(brew --prefix postgresql@17)/bin}"
DB_NAME="${DB_NAME:-platform}"
DB_USER="${DB_USER:-platform}"
DB_PASSWORD="${DB_PASSWORD:-platform}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"

if [ ! -x "$PGBIN/psql" ]; then
  echo "error: psql not found at $PGBIN. Install with: brew install postgresql@17" >&2
  exit 1
fi

# Administrative connection. Homebrew's initdb makes the invoking macOS user a
# superuser on the `postgres` database, which is what lets us create the role
# and install extensions; the application role stays unprivileged.
admin() { "$PGBIN/psql" -v ON_ERROR_STOP=1 -h "$DB_HOST" -p "$DB_PORT" -d "$1" -q "${@:2}"; }

echo "==> role $DB_USER"
admin postgres -c "DO \$\$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '$DB_USER') THEN
    CREATE ROLE $DB_USER LOGIN PASSWORD '$DB_PASSWORD';
  END IF;
END \$\$;"

echo "==> database $DB_NAME"
if ! "$PGBIN/psql" -h "$DB_HOST" -p "$DB_PORT" -d postgres -tAc \
     "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME'" | grep -q 1; then
  "$PGBIN/createdb" -h "$DB_HOST" -p "$DB_PORT" -O "$DB_USER" "$DB_NAME"
fi

# Extensions need superuser (`vector` is not a trusted extension), so they are
# installed on the admin connection, before the schema that depends on them.
echo "==> extensions (01_extensions.sql)"
admin "$DB_NAME" -f "$REPO_ROOT/infra/postgres/init/01_extensions.sql"

# Schema baseline runs AS the application role so the six tables are owned by
# it, matching what the Postgres image produced (it ran init SQL as POSTGRES_USER).
echo "==> schema baseline (02_schema.sql)"
PGPASSWORD="$DB_PASSWORD" "$PGBIN/psql" -v ON_ERROR_STOP=1 -q \
  -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
  -f "$REPO_ROOT/infra/postgres/init/02_schema.sql"

echo "==> alembic upgrade head"
# backend/docker-entrypoint.sh was the only thing that ran migrations
# automatically; that job belongs here now.
cd "$REPO_ROOT/backend"
if [ -x .venv/bin/alembic ]; then .venv/bin/alembic upgrade head; else alembic upgrade head; fi

echo
echo "Done. $DB_NAME ready on $DB_HOST:$DB_PORT as $DB_USER."
