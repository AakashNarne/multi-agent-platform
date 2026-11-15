#!/bin/bash
set -e
cd ~/multi-agent-platform

# Regenerate lockfile from merged package.json
rm frontend/pnpm-lock.yaml
cd frontend
pnpm install
cd ..

# Stage the two remaining files
git add frontend/package.json frontend/pnpm-lock.yaml

echo ""
echo "=== git status before commit ==="
git status

# Commit the merge
git commit -m "merge: sync with main; keep Kishore's theme + Tauri work, my backend + agent work"

echo ""
echo "=== Building to catch broken imports ==="
cd frontend
pnpm build
