import * as Sentry from "@sentry/nextjs";

// Next 15 runs this file only from src/ when the app lives in src/app — at the
// project root it was silently ignored, so server/edge Sentry never initialised.

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
