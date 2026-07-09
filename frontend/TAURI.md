# Desktop shell (Tauri v2) — dev workflow

The desktop app wraps the existing Next.js UI in a native macOS WebKit window.
The Rust host process (`src-tauri/`) owns the infra lifecycle:

```
launch → docker info → (open -a Docker if needed, wait ≤30s)
       → docker compose up -d postgres redis ollama (wait healthy ≤60s)  → docker:ready
       → uv run uvicorn app.main:app --port 8000 (health-poll ≤30s)      → backend:ready
quit   → SIGTERM backend (SIGKILL after 10s) → docker compose down (≤20s)
```

Volumes are never deleted on quit — `compose down` keeps data.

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
- **Port already in use**: a manually-started uvicorn on :8000 makes the
  sidecar exit immediately ("backend exited during startup"); a stray `next
  dev` on :3000 breaks `beforeDevCommand`. Kill the strays and Retry.
- **`frontendDist` caveat**: `tauri build` currently points at `../.next`,
  which is NOT a servable static export — packaging (future task) must switch
  to `output: "export"` or ship the standalone server. `tauri dev` is
  unaffected (uses `devUrl`).
- **Icons**: `bundle.icon` is empty; fine for dev, must be filled before any
  `tauri build` bundling.
