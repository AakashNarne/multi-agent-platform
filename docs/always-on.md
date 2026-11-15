# Keeping the platform running

Two ways to run the stack, depending on whether you want it to be *there* or to
be something you *start*.

## Always on (macOS login agents)

```bash
bash scripts/install-services.sh
```

After this the whole stack comes up when you log in and stays up: PostgreSQL,
Redis and Ollama were already login agents (`brew services start` installs one
per formula), and this adds the two pieces Homebrew knows nothing about — the
API server on `127.0.0.1:8000` and the in-product UI on `127.0.0.1:3000`.
No terminal, no app to open, nothing to remember. launchd restarts either one
if it dies.

What gets written:

| | |
|---|---|
| `~/Library/LaunchAgents/com.multiagentplatform.backend.plist` | runs `scripts/run-backend.sh` |
| `~/Library/LaunchAgents/com.multiagentplatform.frontend.plist` | runs `scripts/run-frontend.sh` |
| `~/Library/Logs/multi-agent-platform/{backend,frontend}.log` | stdout and stderr of each |

The repo path is baked into the generated agents, so re-run the installer if you
move the repository.

### Day-to-day

Neither agent watches for code changes — this is a service, not a dev server.

```bash
# after changing backend code
launchctl kickstart -k "gui/$(id -u)/com.multiagentplatform.backend"

# after changing frontend code
cd frontend && pnpm build
launchctl kickstart -k "gui/$(id -u)/com.multiagentplatform.frontend"

# free :3000 to run `pnpm dev` instead
launchctl stop com.multiagentplatform.frontend

# remove both agents (Homebrew's are left alone)
bash scripts/install-services.sh --uninstall
```

The backend agent deliberately runs without `--reload`. A reload restarts the
process mid-run, which orphans any in-flight agent run — `app/main.py` sweeps
those to `failed` on the next boot, so nothing is stuck, but a run in progress
is lost. Restart it deliberately instead.

New migrations are not applied on restart either; run `scripts/bootstrap-local.sh`
after pulling one. Doing it inside the agent would mean re-running Alembic on
every crash-restart.

### What "always on" means here

While you are logged in and the laptop is awake. A sleeping laptop serves
nothing, and the agents run in your GUI session, so they stop at logout. That is
the right shape for one person testing their own install; it is not a server.

## Started on demand

Unchanged and still supported:

- `open -a "Agent Platform"` — the `.pkg` launcher (`infra/desktop/`) starts the
  services, the backend and the UI, then opens a browser.
- `pnpm tauri dev` from `frontend/` — native window, host process manages the
  backend lifecycle. See `frontend/TAURI.md`.
- By hand: `brew services start postgresql@17 redis ollama`, then
  `cd backend && uvicorn app.main:app --reload` and `cd frontend && pnpm dev`.

All three coexist with the login agents: each checks whether the port is already
serving and reuses what it finds rather than starting a second copy.

## Reaching it from another machine

Out of scope for the login agents, deliberately — both bind `127.0.0.1`, and
widening that would put an unauthenticated-by-default API on whatever network
the laptop joins.

Serving other people means moving the process off the laptop, which is a
different job: the API on a host that stays up, PostgreSQL with pgvector and
Redis alongside it, and `CORS_ALLOW_ORIGINS` plus `NEXT_PUBLIC_API_URL` pointed
at the new origin. `docs/self-hosting.md` covers the hardened single-server
version of that. Note that it changes the product's local-first premise (see
`CLAUDE.md`), so it is a decision, not just a deployment.
