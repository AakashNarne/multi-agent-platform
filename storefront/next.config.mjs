import { fileURLToPath } from "node:url";
import path from "node:path";

import { withSentryConfig } from "@sentry/nextjs/config";

const here = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Pin the tracing root to this app; a stray lockfile higher up the tree
  // otherwise makes Next infer the wrong workspace root.
  outputFileTracingRoot: here,
};

export default withSentryConfig(nextConfig, {
  org: "oberoi-international-school",
  project: "javascript-nextjs",
  silent: !process.env.CI,
  widenClientFileUpload: true,
  webpack: {
    treeshake: { removeDebugLogging: true },
  },
});
