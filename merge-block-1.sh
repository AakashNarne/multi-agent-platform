#!/bin/bash
set -e
cd ~/multi-agent-platform

git rm .claude/helpers/auto-memory-hook.mjs
git rm .claude/helpers/hook-handler.cjs
git rm .claude/helpers/intelligence.cjs
git rm frontend/ruvector.db

for f in \
  frontend/src/components/preferences/mode-selector.tsx \
  frontend/src/components/preferences/preferences-drawer.tsx \
  frontend/src/components/preferences/swatch-grid.tsx \
  frontend/src/components/ui/sheet.tsx \
  frontend/src/lib/theme/accent-scale.ts \
  frontend/src/lib/theme/storage.ts \
  frontend/src/components/agents/markdown-content.tsx
do
  git checkout main -- "$f"
  git add "$f"
done

for f in \
  frontend/src/app/globals.css \
  frontend/src/app/layout.tsx \
  .gitignore \
  .env.example
do
  git checkout --theirs "$f"
  git add "$f"
done

for f in \
  .mcp.json \
  backend/app/api/v1/agents.py \
  backend/app/api/v1/assistant.py \
  backend/app/schemas/agent.py \
  frontend/src/components/agents/agent-form.tsx \
  frontend/src/components/agents/run-console.tsx
do
  git checkout --ours "$f"
  git add "$f"
done

git status
