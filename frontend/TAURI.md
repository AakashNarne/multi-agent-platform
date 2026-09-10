# Desktop shell (Tauri v2) — dev workflow

The desktop app wraps the existing Next.js UI in a native macOS WebKit window.
The Rust host process (`src-tauri/`) owns the infra lifecycle:

```
launch → reap orphan backend from a previous unclean quit (pidfile heuristic)
       → pick a free port (bind 127.0.0.1:0)
       → TCP-probe 127.0.0.1 on 5432 / 6379 / 11434
                     → all required ports open → infra:ready (fast path)
                     → brew not found → infra:missing  (stop; needs install)
       → brew services start <formula> for each closed required service
         (wait ≤30s for the ports)                                        → infra:ready
                     → brew failed      → infra:failed      (payload = brew stderr, ≤400 chars)
                     → ports never open → infra:unavailable
       → uv run uvicorn app.main:app --port <auto> (health-poll ≤30s)     → backend:ready
                     → on failure: backend:failed  (payload = last 20 log lines)
quit   → SIGTERM backend (SIGKILL after 10s) → exit  (services left running)
```

The backend port is **OS-assigned at launch**, not hardcoded 8000 — a leftover
backend from a previous session can't shadow it. The frontend reads the port via
the `get_backend_port` command and points its API base at
`http://127.0.0.1:<port>`; browser mode (`pnpm dev`) keeps using
`NEXT_PUBLIC_API_URL` (default `http://localhost:8000`).

Quitting does **not** stop PostgreSQL, Redis or Ollama. They are machine-wide
Homebrew services that other projects may be using, so the app starts what it
needs and leaves it running — a deliberate behaviour change from the old
`compose down` on quit. Shutdown steps and any errors are appended to `~/Library/Logs/multi-agent-platform/shutdown.log`;
the backend PID is tracked there too (`backend.pid`) so a force-quit orphan can be
reaped on the next launch.

### Event replay (late-attach safety)

The Rust host starts emitting ~10ms into `setup()` — before the webview has
loaded, hydrated, and attached its `listen()` handlers. Tauri does **not** replay
events, so a fast event (e.g. `infra:missing` on a machine without Homebrew)
would otherwise be lost and the splash would hang on "Starting services…". To
close this:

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
| `pnpm tauri dev` (from `frontend/`) | Full desktop experience: services + backend managed for you, native window, splash lifecycle. **Requires the Rust toolchain.** |
| `pnpm dev` (from `frontend/`) | Browser-only UI work. You manage the services and backend yourself (`brew services start postgresql@17 redis ollama`, `cd backend && uvicorn app.main:app --reload`). No splash, no Tauri code paths — `isTauri()` is false. |

Both coexist: `pnpm tauri dev` runs `pnpm dev` internally as its
`beforeDevCommand`, so don't run both simultaneously (port 3000 conflict).

## Logs

- **Rust host logs** (brew/uvicorn spawn errors): printed to the
  terminal where you ran `pnpm tauri dev`. Uvicorn's own stdout/stderr also
  land there (the child inherits the terminal).
- **Webview logs**: right-click → Inspect Element (dev builds include the
  WebKit inspector).
- **Lifecycle events**: watch for `infra:*` / `backend:*` in the console via
  the splash overlay state, or add a temporary `listen("infra:ready", ...)`.

## Tauri-managed services vs manual

The host manages the same Homebrew services you would start by hand; `brew
services list` shows them regardless of who started them. Consequences:

- If the services are already running when the app launches, the port probe
  succeeds immediately and the splash advances without shelling out to brew.
- **Quitting the app leaves them running.** Stop them yourself with
  `brew services stop postgresql@17 redis ollama` if you want the RAM back.
- Ollama is treated as optional: a closed port on 11434 does not block startup,
  since an install can be configured to use only hosted providers.

## Gotchas

- **Rust toolchain**: `rustup update` occasionally needed after Tauri crate
  bumps; a stale toolchain shows up as `cargo check` errors mentioning
  `edition2021`/feature gates.
- **Services installed but not started**: the app runs `brew services start`
  and waits 30s for the ports. A first-ever PostgreSQL start (initdb) can take
  longer — hit Retry in the splash once it settles.
- **Homebrew not on PATH**: a GUI-launched app inherits launchd's minimal PATH,
  so the host resolves `brew` by absolute path (`/opt/homebrew/bin/brew`, then
  `/usr/local/bin/brew`). A Homebrew installed anywhere else reports
  `infra:missing`.
- **Port already in use**: the backend port is now auto-selected, so a
  manually-started uvicorn on :8000 no longer collides — the sidecar just picks
  a different free port and ignores the leftover. (A stray `next dev` on :3000
  still breaks `beforeDevCommand`, since that port is fixed — kill it and Retry.)
- **Force-quit orphans**: Cmd+Q and closing the window both run the full
  shutdown. A Force Quit (SIGKILL) can't be intercepted and may leave the
  uvicorn or node child running; the next launch detects each via its tracked
  PID (only if the command line still matches what we spawned) and terminates
  it before starting fresh.
- **Startup failure messages**: the splash shows the real cause — "Homebrew is
  required" with an install link (brew absent), the brew stderr (service failed
  to start), "PostgreSQL or Redis didn't start" (ports never opened), or the
  last 20 lines of the backend log (sidecar crash) — each with a Retry button
  where retrying can help.
- **How the UI is served**: Next is an app-router application, so there is no
  static export for `frontendDist` to point at. It points at `src-tauri/splash/`
  instead — the page the window shows while the host starts `node server.js`
  from Next's standalone output on its own free port, then navigates the window
  there. `tauri dev` skips all of that: `beforeDevCommand` runs `pnpm dev` and
  `devUrl` loads it directly, which is why the release path is behind
  `#[cfg(not(debug_assertions))]` — two servers competing for one `.next`
  directory corrupts it.
- **`node` not on PATH**: same launchd problem as Homebrew, same fix — the host
  resolves `node` by absolute path (`/opt/homebrew/bin/node`, `/usr/local/bin/node`,
  `/usr/bin/node`). If none exists the window shows a native dialog and quits,
  since the splash has no listeners to report through.
- **Icons**: `bundle.icon` is empty; fine for dev, must be filled before any
  `tauri build` bundling.
