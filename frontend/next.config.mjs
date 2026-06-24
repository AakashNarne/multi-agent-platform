import { withSentryConfig } from "@sentry/nextjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  // Required on Next 14.x for instrumentation.ts to run (default-on in Next 15).
  experimental: { instrumentationHook: true },
  // The browser hits the FastAPI backend directly on the customer's machine. In
  // dev we don't proxy through Next — keeping the network path identical to
  // production simplifies CORS reasoning and matches how the dev dashboard
  // already works.
  //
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
