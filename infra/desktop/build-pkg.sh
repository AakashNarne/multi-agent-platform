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
cp "$REPO/docker-compose.yml" "$APP_DST/Contents/Resources/"
cp "$REPO/.env.example" "$APP_DST/Contents/Resources/"
# Only the init SQL / compose helpers the launcher needs — never secrets,
# node_modules, the local .env, or build artifacts.
mkdir -p "$APP_DST/Contents/Resources/infra"
if [ -d "$REPO/infra/postgres" ]; then
  cp -R "$REPO/infra/postgres" "$APP_DST/Contents/Resources/infra/postgres"
fi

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
