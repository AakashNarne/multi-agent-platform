#!/usr/bin/env bash
# Make the platform start itself at login and stay up, with no terminal and no
# app to open.
#
# PostgreSQL, Redis and Ollama already do this — `brew services start` installs
# a login agent for each. This script does the same for the two pieces Homebrew
# knows nothing about: the API server and the in-product UI. After running it
# once, the whole stack is up whenever you are logged in, and launchd restarts
# anything that dies.
#
#   bash scripts/install-services.sh              # install and start
#   bash scripts/install-services.sh --uninstall  # remove; leaves brew services alone
#
# The repo path is baked into the generated agents, so re-run this if you move
# the repository.
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
AGENTS="$HOME/Library/LaunchAgents"
LOGS="$HOME/Library/Logs/multi-agent-platform"
DOMAIN="gui/$(id -u)"
BACKEND_LABEL="com.multiagentplatform.backend"
FRONTEND_LABEL="com.multiagentplatform.frontend"

unload() {
  local label="$1"
  launchctl bootout "$DOMAIN/$label" 2>/dev/null || true
}

if [ "${1:-}" = "--uninstall" ]; then
  for label in "$BACKEND_LABEL" "$FRONTEND_LABEL"; do
    unload "$label"
    rm -f "$AGENTS/$label.plist"
    echo "removed $label"
  done
  echo
  echo "PostgreSQL, Redis and Ollama are untouched — they are Homebrew's agents."
  echo "Stop those with: brew services stop postgresql@17 redis ollama"
  exit 0
fi

mkdir -p "$AGENTS" "$LOGS"

# The UI agent serves a production build, so there has to be one. Doing this
# before writing the agents means a failed build stops the install rather than
# leaving a login agent that crash-loops on every boot.
echo "==> Building the in-product UI"
( cd "$REPO/frontend" && pnpm install --frozen-lockfile && pnpm build )
[ -f "$REPO/frontend/.next/standalone/server.js" ] \
  || { echo "error: build produced no standalone server" >&2; exit 1; }

# KeepAlive with no conditions means "restart whenever it exits", which is what
# an always-on service wants. ThrottleInterval keeps a genuinely broken config
# (bad .env, missing dependency) from respawning in a tight loop.
write_agent() {
  local label="$1" script="$2"
  cat > "$AGENTS/$label.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/bash</string>
    <string>$REPO/scripts/$script</string>
  </array>
  <key>WorkingDirectory</key><string>$REPO</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>ProcessType</key><string>Background</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
    <key>HOME</key><string>$HOME</string>
  </dict>
  <key>StandardOutPath</key><string>$LOGS/${label##*.}.log</string>
  <key>StandardErrorPath</key><string>$LOGS/${label##*.}.log</string>
</dict>
</plist>
PLIST
  unload "$label"
  launchctl bootstrap "$DOMAIN" "$AGENTS/$label.plist"
  launchctl enable "$DOMAIN/$label"
  echo "installed $label"
}

echo "==> Installing login agents"
write_agent "$BACKEND_LABEL" run-backend.sh
write_agent "$FRONTEND_LABEL" run-frontend.sh

echo "==> Waiting for the stack"
# Written as plain ifs rather than `test && ... || ...` chains: the script runs
# under `set -e`, where a chain whose final command fails takes the whole script
# down — which here would mean exiting on the first second of a normal wait.
api=""
ui=""
for _ in $(seq 1 60); do
  if [ -z "$api" ] && /usr/bin/curl -sf -o /dev/null http://127.0.0.1:8000/api/v1/health; then
    api=up
  fi
  if [ -z "$ui" ] && /usr/bin/curl -sf -o /dev/null http://127.0.0.1:3000; then
    ui=up
  fi
  if [ -n "$api" ] && [ -n "$ui" ]; then
    break
  fi
  sleep 1
done

echo
if [ -n "$api" ]; then
  echo "  API  http://127.0.0.1:8000  ok"
else
  echo "  API  did not answer — see $LOGS/backend.log"
fi
if [ -n "$ui" ]; then
  echo "  UI   http://127.0.0.1:3000  ok"
else
  echo "  UI   did not answer — see $LOGS/frontend.log"
fi
echo
echo "Both start again automatically at login. Useful commands:"
echo "  launchctl kickstart -k $DOMAIN/$BACKEND_LABEL   # restart after backend changes"
echo "  cd frontend && pnpm build && launchctl kickstart -k $DOMAIN/$FRONTEND_LABEL"
echo "  launchctl stop $FRONTEND_LABEL                  # free :3000 for pnpm dev"
echo "  bash scripts/install-services.sh --uninstall"
