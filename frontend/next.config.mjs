import path from "node:path";
import { fileURLToPath } from "node:url";

import { withSentryConfig } from "@sentry/nextjs/config";

const here = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // Next 15 infers the tracing root from the nearest lockfile and picks up a
  // stray ~/package-lock.json, which nests server.js under
  // .next/standalone/<abs path>/ and breaks the Tauri bundle mapping
  // (`../.next/standalone/` -> `frontend/`). Pin it to this package.
  outputFileTracingRoot: here,
  // Verification builds must not overwrite the dev server's chunk manifest in
  // `.next` while `pnpm dev` is serving :3000 — the running app goes unstyled.
  // `NEXT_DIST_DIR=.next-check pnpm build` sends the output elsewhere.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  reactStrictMode: true,
  poweredByHeader: false,
  // instrumentation.ts is stable and on by default since Next 15 — the old
  // `experimental.instrumentationHook` flag is gone (Next 15 warns on it).
  // The browser hits the FastAPI backend directly on the customer's machine. In
  // dev we don't proxy through Next — keeping the network path identical to
  // production simplifies CORS reasoning and matches how the dev dashboard
  // already works.
  //
  // Eight routes became five (Home / Agents / Workflows / Activity /
  // Automations). Anything the operator bookmarked, or any link written before
  // the merge, lands on the view that absorbed it — permanent, because these
  // URLs are not coming back.
  // Retired addresses only. Anything listed here MUST NOT also exist as a
  // route — a redirect that shadows a real page is invisible in the source and
  // shows up as a missing screen, and a redirect pair that points at each other
  // is an ERR_TOO_MANY_REDIRECTS with no stack trace. Both happened when the
  // previous IA's redirects were left in place under the current one:
  // /tools was silently redirected away from its own page, and
  // /runs -> /activity -> /runs looped.
  redirects: async () => [
    { source: "/my-agents", destination: "/agents", permanent: true },
    { source: "/monitoring", destination: "/insights", permanent: true },
    { source: "/triggers", destination: "/schedules", permanent: true },
    { source: "/activity", destination: "/runs", permanent: true },
    { source: "/automations", destination: "/schedules", permanent: true },
  ],

  // typedRoutes is intentionally OFF for now. Next 14.2.x had a known issue
  // where <Link> to an absolute URL (e.g. the localhost:8000 reference in the
  // dashboard) throws during prefetch and unmounts the tree. Reintroduce in
  // phase 9 once we route everything internally.
};

export default withSentryConfig(nextConfig, {
  org: "oberoi-international-school",
  project: "javascript-nextjs",
  silent: !process.env.CI,
  widenClientFileUpload: true,
  webpack: { treeshake: { removeDebugLogging: true } },
});
