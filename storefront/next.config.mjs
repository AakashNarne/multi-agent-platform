import { withSentryConfig } from "@sentry/nextjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Required on Next 14.x for instrumentation.ts to run (default-on in Next 15).
  experimental: { instrumentationHook: true },
};

export default withSentryConfig(nextConfig, {
  org: "oberoi-international-school",
  project: "javascript-nextjs",
  silent: !process.env.CI,
  widenClientFileUpload: true,
  disableLogger: true,
});
