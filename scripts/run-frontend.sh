#!/usr/bin/env bash
# Serve the in-product UI from Next's standalone build.
#
# This is what the com.multiagentplatform.frontend LaunchAgent runs. It serves
# the last `pnpm build`, not a dev server — nothing recompiles here, so after
# changing frontend code rebuild and restart:
#   cd frontend && pnpm build
#   launchctl kickstart -k "gui/$UID/com.multiagentplatform.frontend"
set -uo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
STANDALONE="$REPO/frontend/.next/standalone"
# 3000 specifically: the backend's CORS allowlist names that origin, and the
# browser build defaults its API base to :8000 from there.
PORT="${FRONTEND_PORT:-3000}"

find_bin() {
  local name="$1"; shift
  local cand
  for cand in "$(command -v "$name" 2>/dev/null)" "$@"; do
    if [ -n "$cand" ] && [ -x "$cand" ]; then echo "$cand"; return 0; fi
  done
  return 1
}

NODE="$(find_bin node /opt/homebrew/bin/node /usr/local/bin/node)" || {
  echo "error: node not found. Install it with: brew install node" >&2
  exit 1
}
[ -f "$STANDALONE/server.js" ] || {
  echo "error: no standalone build at $STANDALONE. Run: cd frontend && pnpm build" >&2
  exit 1
}

# Next deliberately leaves .next/static out of the standalone tree and resolves
# it relative to server.js, so without this link every page loads unstyled.
if [ ! -e "$STANDALONE/.next/static" ] && [ -d "$REPO/frontend/.next/static" ]; then
  mkdir -p "$STANDALONE/.next"
  ln -sfn "$REPO/frontend/.next/static" "$STANDALONE/.next/static"
fi

cd "$STANDALONE" || exit 1
# Loopback only. This is one person's machine, not a server on the network.
export PORT HOSTNAME=127.0.0.1 NODE_ENV=production
exec "$NODE" server.js
