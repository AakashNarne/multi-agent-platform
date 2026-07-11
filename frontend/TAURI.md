# Desktop shell (Tauri v2) — dev workflow

The desktop app wraps the existing Next.js UI in a native macOS WebKit window.
The Rust host process (`src-tauri/`) owns the infra lifecycle:

```
launch → reap orphan backend from a previous unclean quit (pidfile heuristic)
       → pick a free port (bind 127.0.0.1:0)
       → docker info → not installed? → docker:missing  (stop; needs install)
                     → installed but down → (open -a Docker, wait ≤30s) → docker:unavailable on timeout
       → docker compose up -d postgres redis ollama (wait healthy ≤60s)  → docker:ready
                     → on failure: docker:failed  (payload = docker stderr, ≤400 chars)
       → uv run uvicorn app.main:app --port <auto> (health-poll ≤30s)     → backend:ready
                     → on failure: backend:failed  (payload = last 20 log lines)
quit   → SIGTERM backend (SIGKILL after 10s) → docker compose down (≤20s) → exit
```

The backend port is **OS-assigned at launch**, not hardcoded 8000 — a leftover
backend from a previous session can't shadow it. The frontend reads the port via
the `get_backend_port` command and points its API base at
`http://127.0.0.1:<port>`; browser mode (`pnpm dev`) keeps using
`NEXT_PUBLIC_API_URL` (default `http://localhost:8000`).

Volumes are never deleted on quit — `compose down` keeps data. Shutdown steps and
any errors are appended to `~/Library/Logs/multi-agent-platform/shutdown.log`;
the backend PID is tracked there too (`backend.pid`) so a force-quit orphan can be
reaped on the next launch.

### Event replay (late-attach safety)

The Rust host starts emitting ~10ms into `setup()` — before the webview has
loaded, hydrated, and attached its `listen()` handlers. Tauri does **not** replay
events, so a fast event (e.g. `docker:missing` on a machine without Docker) would
otherwise be lost and the splash would hang on "Starting Docker…". To close this:

- `emit()` caches the **latest payload per event type** in an in-memory map,
  cleared at the start of each run (so a Retry can't replay a prior run's stale
  terminal state).
- The frontend, right after its listeners are live, calls the `get_startup_events`
  command and replays the cached map through the same handlers — in a fixed
  lifecycle order (transient `*:starting` first, terminal states last) so a cached
  transient can't clobber a cached terminal. Listeners attach *before* the replay
  read, and all state setters are idempotent, so an event caught by both the live
  listener and the replay is harmless.

This is separate from the health-probe fallback, which only recovers the
*ready* race (a 200 from the backend promotes to ready); replay is what recovers
the *failure* races the probe can't distinguish.

## Which workflow when

| Command | Use for |
|---|---|
| `pnpm tauri dev` (from `frontend/`) | Full desktop experience: Docker + backend managed for you, native window, splash lifecycle. **Requires the Rust toolchain.** |
| `pnpm dev` (from `frontend/`) | Browser-only UI work. You manage Docker/backend yourself (`docker compose up -d postgres redis ollama`, `cd backend && uvicorn app.main:app --reload`). No splash, no Tauri code paths — `isTauri()` is false. |

Both coexist: `pnpm tauri dev` runs `pnpm dev` internally as its
`beforeDevCommand`, so don't run both simultaneously (port 3000 conflict).

## Logs

- **Rust host logs** (docker/compose/uvicorn spawn errors): printed to the
  terminal where you ran `pnpm tauri dev`. Uvicorn's own stdout/stderr also
  land there (the child inherits the terminal).
- **Webview logs**: right-click → Inspect Element (dev builds include the
  WebKit inspector).
- **Lifecycle events**: watch for `docker:*` / `backend:*` in the console via
  the splash overlay state, or add a temporary `listen("docker:ready", ...)`.

## Tauri-managed Docker vs manual Docker

The host runs plain `docker compose` against the repo-root
`docker-compose.yml` — the same project (`multi-agent-platform`) you use
manually. `docker compose ps` in a terminal shows the containers regardless of
who started them. Consequences:

- If containers are already up when the app launches, `compose up -d` is a
  no-op and the splash advances quickly.
- **Quitting the app runs `compose down`** — it will stop containers even if
  you originally started them manually. Restart them by hand afterward if you
  were mid-session in the browser workflow.

## Gotchas

- **Rust toolchain**: `rustup update` occasionally needed after Tauri crate
  bumps; a stale toolchain shows up as `cargo check` errors mentioning
  `edition2021`/feature gates.
- **Docker Desktop not running**: the app tries `open -a "Docker"` and waits
  30s. First-ever Docker Desktop launch (license prompt) takes longer — hit
  Retry in the splash once Docker settles.
- **Port already in use**: the backend port is now auto-selected, so a
  manually-started uvicorn on :8000 no longer collides — the sidecar just picks
  a different free port and ignores the leftover. (A stray `next dev` on :3000
  still breaks `beforeDevCommand`, since that port is fixed — kill it and Retry.)
- **Force-quit orphans**: Cmd+Q and closing the window both run the full
  shutdown. A Force Quit (SIGKILL) can't be intercepted and may leave the
  uvicorn child running; the next launch detects it via the tracked PID (only
  if it still looks like our backend) and terminates it before starting fresh.
- **Startup failure messages**: the splash shows the real cause — "Docker
  Desktop is required" with a download button (not installed), the docker
  compose stderr (compose failure), or the last 20 lines of the backend log
  (sidecar crash) — each with a Retry button where retrying can help.
- **`frontendDist` caveat**: `tauri build` currently points at `../.next`,
  which is NOT a servable static export — packaging (future task) must switch
  to `output: "export"` or ship the standalone server. `tauri dev` is
  unaffected (uses `devUrl`).
- **Icons**: `bundle.icon` is empty; fine for dev, must be filled before any
  `tauri build` bundling.
