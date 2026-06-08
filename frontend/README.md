# Frontend (in-product UI)

Next.js 14 App Router app that ships with the platform and runs on the customer's machine. Talks to the FastAPI backend at `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`).

## Local dev

```bash
# Backend must be running first — see ../backend/README.md.

cp .env.local.example .env.local       # then edit
pnpm install
pnpm generate                          # codegen API types from /openapi.json
pnpm dev                               # http://localhost:3000
```

The dashboard at the backend's `/` is still there for low-level inspection; this in-product UI is the surface real users see.

## Scripts

```
pnpm dev         next dev on :3000
pnpm build       production build
pnpm start       serve the build on :3000
pnpm lint        next lint
pnpm typecheck   tsc --noEmit (strict mode)
pnpm generate    regenerate src/lib/api/generated/schema.ts from OpenAPI
```

All four checks (lint + typecheck + build + generate) must pass before a phase is considered done.

## Layout

```
src/
  app/                    App Router pages
    layout.tsx            root layout (sidebar + header)
    page.tsx              dashboard
    agents/page.tsx       (builder lands in phase 7)
    workflows/page.tsx    (builder lands in phase 8)
    triggers/page.tsx     trigger CRUD
    runs/page.tsx         (rich view lands in phase 9)
    tools/page.tsx        registered tools
    globals.css
  components/
    sidebar.tsx           primary nav
    header.tsx            health badge + theme toggle
    theme-provider.tsx
    theme-toggle.tsx
    query-provider.tsx    TanStack Query
    ui/                   shadcn primitives
  lib/
    utils.ts              cn() helper
    env.ts                runtime env validation
    store.ts              Zustand (UI state)
    api/
      client.ts           openapi-fetch wrapper (bearer auth)
      hooks.ts            typed TanStack Query hooks
      generated/          generated from OpenAPI — DO NOT HAND-EDIT
```

## Conventions

- TypeScript `strict`, no `any`, no `// @ts-ignore`.
- Absolute imports via `@/`.
- API types regenerate on schema change — never hand-edit `src/lib/api/generated/`.
- Components are server components by default; mark client-only with `"use client"`.
