import * as Sentry from "@sentry/nextjs";

// Disabled when NEXT_PUBLIC_SENTRY_DSN is unset (the SDK no-ops on an empty DSN).
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  sendDefaultPii: true,
  enableLogs: true,
  tracesSampleRate: 1.0,
});

// Lets Sentry trace App Router navigations (Next 15.3+ client instrumentation hook).
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
