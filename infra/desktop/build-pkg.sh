#!/usr/bin/env bash
# Build a macOS installer package (.pkg) that installs AgentPlatform.app into
# /Applications. Produces an UNSIGNED package by default; signing + notarization
# require an Apple Developer ID and are printed as the next step (see README).
#
# Usage:
#   bash infra/desktop/build-pkg.sh
#   VERSION=0.9.1 bash infra/desktop/build-pkg.sh
set -euo pipefail

# Stop macOS from writing AppleDouble (._*) sidecar files into the payload.
export COPYFILE_DISABLE=1

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
APP_SRC="$HERE/AgentPlatform.app"
VERSION="${VERSION:-0.9.0}"
IDENT="${IDENT:-com.agentplatform.desktop}"

BUILD="$HERE/build"
STAGE="$BUILD/root"
APP_DST="$STAGE/Applications/AgentPlatform.app"

echo "==> Staging app bundle (v$VERSION)"
rm -rf "$BUILD"
mkdir -p "$APP_DST/Contents/MacOS" "$APP_DST/Contents/Resources"

cp "$APP_SRC/Contents/Info.plist" "$APP_DST/Contents/Info.plist"
cp "$APP_SRC/Contents/MacOS/agent-platform" "$APP_DST/Contents/MacOS/agent-platform"
chmod +x "$APP_DST/Contents/MacOS/agent-platform"

echo "==> Bundling runtime files into Resources"
# The layout under Resources mirrors the repo (backend/, infra/, scripts/) so
# the bundled bootstrap script resolves its own paths unmodified. Nothing here
# is containerised any more, so the backend source ships in the bundle and the
# launcher builds a virtualenv from it on first run.
cp "$REPO/.env.example" "$APP_DST/Contents/Resources/"

mkdir -p "$APP_DST/Contents/Resources/infra" "$APP_DST/Contents/Resources/scripts"
if [ -d "$REPO/infra/postgres" ]; then
  cp -R "$REPO/infra/postgres" "$APP_DST/Contents/Resources/infra/postgres"
fi
cp "$REPO/scripts/bootstrap-local.sh" "$APP_DST/Contents/Resources/scripts/"
chmod +x "$APP_DST/Contents/Resources/scripts/bootstrap-local.sh"

# Backend source, minus anything that must never ship: the local virtualenv and
# its multi-hundred-MB tree, caches, test fixtures, and any stray .env.
/usr/bin/rsync -a \
  --exclude ".venv/" \
  --exclude "__pycache__/" \
  --exclude "*.pyc" \
  --exclude ".pytest_cache/" \
  --exclude "pytest-cache-files-*/" \
  --exclude "*.egg-info/" \
  --exclude ".env" \
  --exclude "tests/" \
  "$REPO/backend/" "$APP_DST/Contents/Resources/backend/"

# Fail loudly rather than shipping a bundle that cannot install its own deps.
[ -f "$APP_DST/Contents/Resources/backend/pyproject.toml" ] \
  || { echo "error: backend/pyproject.toml missing from the staged bundle" >&2; exit 1; }

echo "==> Building the in-product frontend"
# next.config sets output:"standalone", which emits a self-contained server
# plus a pruned node_modules — that is what lets the launcher start the UI with
# nothing but `node`, and is why the bundle needs no npm install on the
# customer's machine.
#
# Two directories Next deliberately leaves out of the standalone tree have to
# be copied in by hand; this is documented Next behaviour, not a workaround.
# Without them every page loads with no JS and no CSS.
( cd "$REPO/frontend" && pnpm install --frozen-lockfile && pnpm build )

FE_SRC="$REPO/frontend"
FE_DST="$APP_DST/Contents/Resources/frontend"
[ -f "$FE_SRC/.next/standalone/server.js" ] \
  || { echo "error: frontend build produced no standalone server (is output:\"standalone\" still set in next.config?)" >&2; exit 1; }

/usr/bin/rsync -a "$FE_SRC/.next/standalone/" "$FE_DST/"
/usr/bin/rsync -a "$FE_SRC/.next/static/" "$FE_DST/.next/static/"
if [ -d "$FE_SRC/public" ]; then
  /usr/bin/rsync -a "$FE_SRC/public/" "$FE_DST/public/"
fi

[ -d "$FE_DST/.next/static" ] \
  || { echo "error: frontend static assets missing from the staged bundle" >&2; exit 1; }

PKG_UNSIGNED="$BUILD/AgentPlatform-$VERSION-unsigned.pkg"
echo "==> Building component package"
pkgbuild \
  --root "$STAGE" \
  --identifier "$IDENT" \
  --version "$VERSION" \
  --install-location "/" \
  "$PKG_UNSIGNED"

echo ""
echo "Built (unsigned): $PKG_UNSIGNED"
echo ""
echo "Install locally to test:"
echo "  sudo installer -pkg \"$PKG_UNSIGNED\" -target /"
echo ""
echo "To distribute, sign + notarize with your Apple Developer ID:"
echo "  productsign --sign \"Developer ID Installer: YOUR NAME (TEAMID)\" \\"
echo "    \"$PKG_UNSIGNED\" \"$BUILD/AgentPlatform-$VERSION.pkg\""
echo "  xcrun notarytool submit \"$BUILD/AgentPlatform-$VERSION.pkg\" \\"
echo "    --apple-id YOU@example.com --team-id TEAMID --password APP_SPECIFIC_PASSWORD --wait"
echo "  xcrun stapler staple \"$BUILD/AgentPlatform-$VERSION.pkg\""
