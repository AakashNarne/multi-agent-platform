# Desktop packaging (macOS `.pkg`) — Phase 18 prototype

Packages the in-product UI as a downloadable Mac app. This is **packaging and
orchestration, not a rewrite**: the platform is already local-first Docker
Compose, so the app is a thin launcher around the existing stack.

Laptops only, macOS only, `.pkg` only for now (no `.dmg`, no Windows/Linux).

## What this builds

`AgentPlatform.app` — a small launcher installed into `/Applications`. On open it:

1. Seeds a working directory at `~/Library/Application Support/AgentPlatform/`
   (copies the bundled `docker-compose.yml` + `infra/`, and generates a `.env`
   with a random `API_KEY` on first run).
2. Finds Docker, starts Docker Desktop if the daemon is down.
3. Brings up the stack (`docker compose up -d postgres redis ollama`, plus the
   `app` profile when present).
4. Opens the UI in the default browser.

Logs: `~/Library/Application Support/AgentPlatform/launch.log`.

## Prerequisites

- **Docker Desktop** (the v1 runtime decision — see `docs/roadmap.md`, Phase 18).
  The audience is already Docker-comfortable; bundling Postgres/Redis/Ollama
  natively is deferred to 18b.
- Apple Silicon or Intel Mac on macOS 13+.
- For *building* the `.pkg`: Xcode command-line tools (`pkgbuild`,
  `productbuild`, `productsign`, `notarytool`).

## Build

```bash
bash infra/desktop/build-pkg.sh
# → infra/desktop/build/AgentPlatform-0.9.0-unsigned.pkg
```

Install locally to test:

```bash
sudo installer -pkg infra/desktop/build/AgentPlatform-0.9.0-unsigned.pkg -target /
open -a "Agent Platform"
```

## Two prerequisites before this is a shippable installer

1. **Containerize backend + frontend.** Today the `backend` and `frontend`
   services in `docker-compose.yml` are placeholders (`alpine sleep infinity`,
   gated behind the `app` profile); the real backend runs via `uvicorn` and the
   frontend via `pnpm dev`. Until both have Dockerfiles and real `app`-profile
   service definitions, the launcher boots the infra and opens the backend dev
   dashboard (`:8000`); the in-product Next.js UI (`:3000`) only appears once the
   frontend is containerized. The launcher already prefers `:3000` when reachable.

2. **Sign + notarize.** An unsigned `.pkg` is blocked by Gatekeeper. With an
   Apple Developer ID:

   ```bash
   productsign --sign "Developer ID Installer: YOUR NAME (TEAMID)" \
     build/AgentPlatform-0.9.0-unsigned.pkg build/AgentPlatform-0.9.0.pkg
   xcrun notarytool submit build/AgentPlatform-0.9.0.pkg \
     --apple-id YOU@example.com --team-id TEAMID --password APP_SPECIFIC_PASSWORD --wait
   xcrun stapler staple build/AgentPlatform-0.9.0.pkg
   ```

   The app's executable inside the bundle should also be signed (hardened
   runtime) before the installer is signed; add a `codesign --deep --options
   runtime` step in `build-pkg.sh` once the Developer ID cert is available.

## Distribution

The signed `.pkg` is served by the storefront behind a download token, tied to
licensing (Phase 12). First launch pulls the Ollama model (multi-GB); offer a
cloud LLM provider (OpenRouter/Gemini) for users who don't want the local
download.

`build/` is throwaway output — add it to `.gitignore` if it isn't already.
