"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { useAppLifecycle } from "@/lib/tauri/use-app-lifecycle";
import { cn } from "@/lib/utils";

/**
 * Desktop-shell splash: covers the app while the Rust host brings Docker and
 * the backend up, then fades out (motion tokens from DESIGN.md §6). Renders
 * nothing at all in a plain browser session.
 */
export function StartupOverlay(): React.ReactElement | null {
  const { dockerStatus, backendStatus, dockerError, backendError, retry } =
    useAppLifecycle();
  const [gone, setGone] = React.useState(false);

  // SSR and the first client render both return null (see the early return
  // below), so the server HTML and the first client HTML agree. Without this,
  // isTauri() is false during SSR but true on the client's first render inside
  // a Tauri webview, so the overlay (with its "Multi-Agent Platform" text)
  // rendered only on the client — the source of the hydration mismatch.
  // Anything Tauri-dependent is now painted only after mount.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);

  const ready = dockerStatus === "ready" && backendStatus === "ready";

  // Unmount after the fade completes (--duration-long = 450ms).
  React.useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => setGone(true), 500);
    return () => window.clearTimeout(t);
  }, [ready]);

  if (!mounted || dockerStatus === "browser" || gone) return null;

  const failed =
    dockerStatus === "failed" ||
    dockerStatus === "unavailable" ||
    backendStatus === "failed";
  const error = dockerError ?? backendError;

  const label = failed
    ? "Startup failed"
    : dockerStatus !== "ready"
      ? "Starting Docker..."
      : backendStatus !== "ready"
        ? "Starting backend..."
        : "Ready";

  return (
    <div
      aria-live="polite"
      className={cn(
        "fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-canvas",
        "transition-opacity duration-long ease-apple",
        ready ? "pointer-events-none opacity-0" : "opacity-100",
      )}
    >
      <div className="text-sm font-semibold tracking-tight">
        Multi-Agent Platform
      </div>

      {failed ? (
        <div className="flex max-w-md flex-col items-center gap-3 px-6 text-center">
          <p className="text-sm text-destructive">{error ?? "Startup failed."}</p>
          <Button variant="outline" size="sm" onClick={retry}>
            Retry
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-xs text-muted">
          {!ready ? (
            <span
              className="size-3 animate-spin rounded-full border border-faint border-t-accent"
              aria-hidden
            />
          ) : null}
          {label}
        </div>
      )}
    </div>
  );
}
