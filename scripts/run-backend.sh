#!/usr/bin/env bash
# Start the API server, after waiting for the data services it needs.
#
# This is what the com.multiagentplatform.backend LaunchAgent runs, and it is
# also runnable by hand. The wait matters: launchd starts all login agents at
# once with no ordering between them, so this process and PostgreSQL race every
# time you log in. Without the wait the backend loses that race, exits, and
# launchd restarts it on a ten-second throttle until Postgres happens to win.
set -uo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
HOST="${BACKEND_HOST:-127.0.0.1}"
PORT="${BACKEND_PORT:-8000}"

# launchd hands an agent a minimal PATH with no /opt/homebrew/bin, so every
# binary is resolved explicitly.
find_bin() {
  local name="$1"; shift
  local cand
  for cand in "$(command -v "$name" 2>/dev/null)" "$@"; do
    if [ -n "$cand" ] && [ -x "$cand" ]; then echo "$cand"; return 0; fi
  done
  return 1
}
port_open() { /usr/bin/nc -z 127.0.0.1 "$1" >/dev/null 2>&1; }

UV="$(find_bin uv "$HOME/.local/bin/uv" /opt/homebrew/bin/uv /usr/local/bin/uv)" || {
  echo "error: uv not found. Install it from https://docs.astral.sh/uv/" >&2
  exit 1
}

for _ in $(seq 1 60); do
  port_open 5432 && port_open 6379 && break
  sleep 1
done
port_open 5432 || { echo "error: PostgreSQL never came up on 5432" >&2; exit 1; }
port_open 6379 || { echo "error: Redis never came up on 6379" >&2; exit 1; }

# No --reload. This is a service, and a reload restarts the process mid-run,
# which orphans any in-flight agent run (app/main.py sweeps those to failed on
# the next boot). After changing backend code, restart it deliberately:
#   launchctl kickstart -k "gui/$UID/com.multiagentplatform.backend"
cd "$REPO/backend" || exit 1
exec "$UV" run uvicorn app.main:app --host "$HOST" --port "$PORT"
