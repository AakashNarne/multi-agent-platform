# Desktop packaging (macOS `.pkg`) — Phase 18 prototype

Packages the in-product UI as a downloadable Mac app. This is **packaging and
orchestration, not a rewrite**: the platform is already local-first, so the app
is a launcher around the existing native stack.

Laptops only, macOS only, `.pkg` only for now (no `.dmg`, no Windows/Linux).

## What this builds

`AgentPlatform.app` — a small launcher installed into `/Applications`. On open it:

1. Seeds a working directory at `~/Library/Application Support/AgentPlatform/`
   (copies the bundled `backend/`, `frontend/`, `infra/` and `scripts/` out of
   `Resources/`, mirroring the repo layout so the bundled `bootstrap-local.sh`
   resolves its paths unmodified, and generates a `.env` with a random
   `API_KEY` on first run).
2. Starts `postgresql@17` and `redis` via `brew services` if their ports are
   closed, and waits for them.
3. Runs `uv sync` and `scripts/bootstrap-local.sh` (schema baseline + migrations).
4. Starts `uvicorn` on 127.0.0.1:8000 unless something already holds the port.
5. Starts the in-product UI: Next's standalone `server.js` under `node`, on
   3000 when that port is free and the next free port after it otherwise. A
   `pnpm dev` already serving 3000 is reused rather than duplicated.
6. Opens that URL in the default browser.

Nothing here needs a terminal, and nothing needs a package manager on the
customer's machine: the standalone build ships its own pruned `node_modules`.

Logs: `~/Library/Application Support/AgentPlatform/launch.log`.

## Prerequisites

- **Homebrew**, with `postgresql@17`, `pgvector` and `redis` installed
  (`scripts/install.sh` does this). The launcher starts services but does not
  install them.
- **[uv](https://docs.astral.sh/uv/)**, used to create the backend virtualenv
  inside the working directory.
- **node**, used to run the bundled UI server. No `npm install` step — the
  standalone build carries its dependencies.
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

## One prerequisite before this is a shippable installer

**Sign + notarize.** An unsigned `.pkg` is blocked by Gatekeeper. With an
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
download. Requiring Homebrew is the current install-friction tradeoff — see the
decision log in `docs/roadmap.md`.

`build/` is throwaway output — add it to `.gitignore` if it isn't already.
