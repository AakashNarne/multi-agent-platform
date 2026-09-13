"use client";

import * as React from "react";
import { invoke } from "@tauri-apps/api/core";

import { Button } from "@/components/ui/button";
import { useAppLifecycle } from "@/lib/tauri/use-app-lifecycle";


/** Where "Install Homebrew" sends the user (opened via the Rust command). */
const HOMEBREW_URL = "https://brew.sh";

type ErrorKind =
  | "infra-missing"
  | "infra-unavailable"
  | "infra-failed"
  | "backend-failed"
  | null;

const HEADLINE: Record<Exclude<ErrorKind, null>, string> = {
  "infra-missing": "Homebrew is required",
  "infra-unavailable": "PostgreSQL or Redis didn’t start",
  "infra-failed": "Couldn’t start the local services",
  "backend-failed": "The backend failed to start",
};

/**
 * Desktop-shell splash: covers the app while the Rust host brings the local
 * services (PostgreSQL, Redis) and the backend up, then fades out (motion
 * tokens from DESIGN.md §6). Renders nothing at all in a plain browser
 * session. On failure it surfaces the real cause per failure path (Homebrew
 * missing / brew stderr / backend log tail).
 */
export function StartupOverlay(): React.ReactElement | null {
  const { infraStatus, backendStatus, infraError, backendError, retry } =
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

  const ready = infraStatus === "ready" && backendStatus === "ready";

  // Unmount after the fade completes (--duration-long = 450ms).
  React.useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => setGone(true), 500);
    return () => window.clearTimeout(t);
  }, [ready]);

  if (!mounted || infraStatus === "browser" || gone) return null;

  const errorKind: ErrorKind =
    infraStatus === "missing"
      ? "infra-missing"
      : infraStatus === "unavailable"
        ? "infra-unavailable"
        : infraStatus === "failed"
          ? "infra-failed"
          : backendStatus === "failed"
            ? "backend-failed"
            : null;

  const label =
    infraStatus !== "ready"
      ? "Starting services…"
      : backendStatus !== "ready"
        ? "Starting backend…"
        : "Ready";

  return (
    <div
      aria-live="polite"
    >
      <div>
        Multi-Agent Platform
      </div>

      {errorKind ? (
        <StartupError
          kind={errorKind}
          detail={errorKind === "backend-failed" ? backendError : infraError}
          onRetry={retry}
        />
      ) : (
        <div>
          {!ready ? (
            <span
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
  // infra/backend failures carry raw stderr / a log tail — show it in a
  // scrollable monospace block. Missing/unavailable carry a friendly sentence.
  const isLogDetail = kind === "infra-failed" || kind === "backend-failed";

  return (
    <div>
      <p>{HEADLINE[kind]}</p>

      {detail ? (
        isLogDetail ? (
          <pre>
            {detail}
          </pre>
        ) : (
          <p>{detail}</p>
        )
      ) : null}

      <div>
        {kind === "infra-missing" ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void invoke("open_external", { url: HOMEBREW_URL })}
          >
            Install Homebrew
          </Button>
        ) : null}
        <Button size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    </div>
  );
}
