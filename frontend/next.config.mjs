import { withSentryConfig } from "@sentry/nextjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // Verification builds must not overwrite the dev server's chunk manifest in
  // `.next` while `pnpm dev` is serving :3000 — the running app goes unstyled.
  // `NEXT_DIST_DIR=.next-check pnpm build` sends the output elsewhere.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  reactStrictMode: true,
  poweredByHeader: false,
  // Required on Next 14.x for instrumentation.ts to run (default-on in Next 15).
  experimental: { instrumentationHook: true },
  // The browser hits the FastAPI backend directly on the customer's machine. In
  // dev we don't proxy through Next — keeping the network path identical to
  // production simplifies CORS reasoning and matches how the dev dashboard
  // already works.
  //
  // Eight routes became five (Home / Agents / Workflows / Activity /
  // Automations). Anything the operator bookmarked, or any link written before
  // the merge, lands on the view that absorbed it — permanent, because these
  // URLs are not coming back.
  redirects: async () => [
    { source: "/my-agents", destination: "/agents", permanent: true },
    { source: "/tools", destination: "/agents?tab=tools", permanent: true },
    { source: "/runs", destination: "/activity", permanent: true },
    { source: "/monitoring", destination: "/activity?tab=charts", permanent: true },
    { source: "/triggers", destination: "/automations", permanent: true },
  ],

  // typedRoutes is intentionally OFF for now. Next 14.2.x has a known issue
  // where <Link> to an absolute URL (e.g. the localhost:8000 reference in the
  // dashboard) throws during prefetch and unmounts the tree. Reintroduce in
  // phase 9 once we route everything internally.
};

export default withSentryConfig(nextConfig, {
  org: "oberoi-international-school",
  project: "javascript-nextjs",
  silent: !process.env.CI,
  widenClientFileUpload: true,
  disableLogger: true,
});
