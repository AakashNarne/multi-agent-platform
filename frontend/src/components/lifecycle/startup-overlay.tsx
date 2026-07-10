"use client";

import * as React from "react";
import { invoke } from "@tauri-apps/api/core";

import { Button } from "@/components/ui/button";
import { useAppLifecycle } from "@/lib/tauri/use-app-lifecycle";
import { cn } from "@/lib/utils";

/** Where "Get Docker Desktop" sends the user (opened via the Rust command). */
const DOCKER_URL = "https://www.docker.com/products/docker-desktop/";

type ErrorKind =
  | "docker-missing"
  | "docker-unavailable"
  | "docker-failed"
  | "backend-failed"
  | null;

const HEADLINE: Record<Exclude<ErrorKind, null>, string> = {
  "docker-missing": "Docker Desktop is required",
  "docker-unavailable": "Docker Desktop isn’t running",
  "docker-failed": "Couldn’t start the infrastructure",
  "backend-failed": "The backend failed to start",
};

/**
 * Desktop-shell splash: covers the app while the Rust host brings Docker and
 * the backend up, then fades out (motion tokens from DESIGN.md §6). Renders
 * nothing at all in a plain browser session. On failure it surfaces the real
 * cause per failure path (docker missing / compose stderr / backend log tail).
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

  const errorKind: ErrorKind =
    dockerStatus === "missing"
      ? "docker-missing"
      : dockerStatus === "unavailable"
        ? "docker-unavailable"
        : dockerStatus === "failed"
          ? "docker-failed"
          : backendStatus === "failed"
            ? "backend-failed"
            : null;

  const label =
    dockerStatus !== "ready"
      ? "Starting Docker…"
      : backendStatus !== "ready"
        ? "Starting backend…"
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

      {errorKind ? (
        <StartupError
          kind={errorKind}
          detail={errorKind === "backend-failed" ? backendError : dockerError}
          onRetry={retry}
        />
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

function StartupError({
  kind,
  detail,
  onRetry,
}: {
  kind: Exclude<ErrorKind, null>;
  detail: string | null;
  onRetry: () => void;
}): React.ReactElement {
  // docker/backend failures carry raw stderr / a log tail — show it in a
  // scrollable monospace block. Missing/unavailable carry a friendly sentence.
  const isLogDetail = kind === "docker-failed" || kind === "backend-failed";

  return (
    <div className="flex max-w-md flex-col items-center gap-3 px-6 text-center">
      <p className="text-sm font-medium text-state-failed">{HEADLINE[kind]}</p>

      {detail ? (
        isLogDetail ? (
          <pre className="max-h-40 w-full overflow-auto whitespace-pre-wrap break-words rounded-md border border-faint bg-panel/60 p-3 text-left font-mono text-[11px] leading-relaxed text-muted">
            {detail}
          </pre>
        ) : (
          <p className="text-xs text-muted">{detail}</p>
        )
      ) : null}

      <div className="flex items-center gap-2">
        {kind === "docker-missing" ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void invoke("open_external", { url: DOCKER_URL })}
          >
            Get Docker Desktop
          </Button>
        ) : null}
        <Button size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    </div>
  );
}
