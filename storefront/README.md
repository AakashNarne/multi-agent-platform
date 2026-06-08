# Storefront

Public-facing Next.js 14 app — landing, pricing, marketplace, checkout, account management. Deployed publicly (Vercel free tier in production). Distinct from `../frontend/` which is the in-product UI buyers run on their own machine.

## Local dev

```bash
cp .env.local.example .env.local       # then edit NEXTAUTH_SECRET
pnpm install
pnpm dev                               # http://localhost:3001
```

The backend (`../backend`) doesn't need to be running for the landing / pricing / sign-in pages; it's only consulted by the marketplace + checkout flows added in phases 11–12.

## Scripts

```
pnpm dev         next dev on :3001
pnpm build       production build
pnpm start       serve the build on :3001
pnpm lint        next lint
pnpm typecheck   tsc --noEmit (strict mode)
```

All four (lint + typecheck + build) must pass before a phase is considered done.

## Layout

```
src/
  app/
    layout.tsx          root layout (top nav + footer)
    page.tsx            landing
    pricing/page.tsx    two-tier pricing
    sign-in/page.tsx    NextAuth Credentials sign-in
    account/page.tsx    post-login dashboard stub
    api/auth/[...nextauth]/route.ts   NextAuth route handler
    globals.css
  components/
    nav.tsx
    footer.tsx
    pricing-card.tsx
    section.tsx
    ui/                 shadcn primitives (minimal subset)
  lib/
    auth.ts             NextAuth config + helpers
    utils.ts            cn() helper
auth.config.ts          NextAuth provider config (edge-safe)
```

## Conventions

- TypeScript `strict`, no `any`, no `// @ts-ignore`.
- Absolute imports via `@/`.
- Visual identity: minimalistic but bold — white canvas, black ink, single yellow accent shared with the in-product UI. Heavy whitespace. Big display type. No gradients, no illustrations, no decoration.
- Components are server components by default; mark client-only with `"use client"`.
