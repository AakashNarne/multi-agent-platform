"use client";

import * as React from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

import { resolveApiBase } from "@/lib/tauri/api-url";

export type InfraStatus =
  | "browser"
  | "starting"
  | "ready"
  | "failed"
  | "unavailable"
  | "missing";
export type BackendStatus =
  | "browser"
  | "waiting"
  | "starting"
  | "ready"
  | "failed";

export interface AppLifecycle {
  infraStatus: InfraStatus;
  backendStatus: BackendStatus;
  infraError: string | null;
  backendError: string | null;
  /** Re-runs the host startup sequence (PostgreSQL + Redis, then backend). */
  retry: () => void;
}

/**
 * Subscribes to the lifecycle events the Rust host emits. Outside a Tauri
 * webview (plain `pnpm dev` in a browser) both statuses are "browser" and
 * nothing is subscribed — the browser workflow is untouched.
 */
export function useAppLifecycle(): AppLifecycle {
  const inTauri = React.useMemo(() => isTauri(), []);
  const [infraStatus, setInfraStatus] = React.useState<InfraStatus>(
    inTauri ? "starting" : "browser",
  );
  const [backendStatus, setBackendStatus] = React.useState<BackendStatus>(
    inTauri ? "waiting" : "browser",
  );
  const [infraError, setInfraError] = React.useState<string | null>(null);
  const [backendError, setBackendError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!inTauri) return;
    let cancelled = false;
    const unlisteners: UnlistenFn[] = [];

    // Named handlers so the exact same logic serves both live events and the
    // replay of events that fired before we attached. All setters are
    // idempotent, so an event seen by both paths is harmless.
    const handlers = new Map<string, (msg: string) => void>([
      [
        "infra:starting",
        () => {
          setInfraStatus("starting");
          setInfraError(null);
        },
      ],
      ["infra:ready", () => setInfraStatus("ready")],
      [
        "infra:failed",
        (msg) => {
          setInfraStatus("failed");
          setInfraError(msg);
        },
      ],
      [
        "infra:unavailable",
        (msg) => {
          setInfraStatus("unavailable");
          setInfraError(msg);
        },
      ],
      [
        "infra:missing",
        (msg) => {
          setInfraStatus("missing");
          setInfraError(msg);
        },
      ],
      [
        "backend:starting",
        () => {
          setBackendStatus("starting");
          setBackendError(null);
        },
      ],
      ["backend:ready", () => setBackendStatus("ready")],
      [
        "backend:failed",
        (msg) => {
          setBackendStatus("failed");
          setBackendError(msg);
        },
      ],
    ]);

    // Order to apply cached events in: transient "starting" states first,
    // terminal states last. The Rust cache is keyed by event type (no temporal
    // order), so this guarantees a cached transient can't clobber a cached
    // terminal — the replayed end state equals the last real transition.
    const REPLAY_ORDER = [
      "infra:starting",
      "infra:ready",
      "infra:unavailable",
      "infra:missing",
      "infra:failed",
      "backend:starting",
      "backend:ready",
      "backend:failed",
    ];

    // Attach every live listener first. We collect the listen() promises so we
    // can replay only AFTER the listeners are actually live — any event that
    // fires during/after replay is then also caught live (idempotent setters).
    const attaching = Array.from(handlers, ([event, handler]) =>
      listen<string>(event, (e) => handler(e.payload)).then((un) => {
        if (cancelled) un();
        else unlisteners.push(un);
      }),
    );

    // Replay what fired before the webview attached. This is what fixes the
    // hang: the Rust host emits ~10ms in (e.g. infra:missing when Homebrew is
    // absent), long before these listeners exist, and Tauri never replays. The
    // cached snapshot recovers every missed event.
    void Promise.all(attaching).then(async () => {
      if (cancelled) return;
      try {
        const cached =
          await invoke<Record<string, string>>("get_startup_events");
        if (cancelled) return;
        for (const event of REPLAY_ORDER) {
          const payload = cached[event];
          const handler = handlers.get(event);
          if (payload !== undefined && handler) handler(payload);
        }
      } catch (err) {
        // Older Rust binary without the command (mixed dev state): live events
        // still work; only the pre-attach window stays unrecoverable.
        console.warn(
          "[lifecycle] get_startup_events unavailable; using live events only",
          err,
        );
      }
    });

    // Recover from the subscribe-after-emit race. The Rust host starts the
    // sequence in setup() and emits infra:*/backend:* from a worker thread;
    // on a warm start (services + backend already up) the whole sequence can
    // finish and emit infra:ready + backend:ready *before* this webview has
    // attached the listeners above. Tauri events aren't replayed, so those
    // would be missed and the splash would hang. A 200 from the backend health
    // endpoint means both the services and the backend are up, so we promote
    // to ready regardless of whether the events were seen. This only ever
    // promotes to ready — failure states stay owned by the infra:failed /
    // backend:failed events. Probes the dynamically-resolved base URL (the
    // OS-assigned backend port), so a leftover backend on the old port can't
    // trigger a false-positive.
    let poll: number | undefined;
    let attempts = 0;
    // ~120s at 1.5s — comfortably covers a cold infra(≤30s)+backend(≤30s) start.
    const MAX_ATTEMPTS = 80;
    const stopPoll = (): void => {
      if (poll !== undefined) {
        window.clearInterval(poll);
        poll = undefined;
      }
    };
    const probe = async (): Promise<void> => {
      attempts += 1;
      try {
        const base = await resolveApiBase();
        const res = await fetch(`${base}/api/v1/health`, { cache: "no-store" });
        if (!cancelled && res.ok) {
          setInfraStatus("ready");
          setBackendStatus("ready");
          stopPoll();
          return;
        }
      } catch {
        // Backend not answering yet — keep polling until it does (or the cap).
      }
      if (attempts >= MAX_ATTEMPTS) stopPoll();
    };
    void probe();
    poll = window.setInterval(() => void probe(), 1500);

    return () => {
      cancelled = true;
      stopPoll();
      for (const un of unlisteners) un();
    };
  }, [inTauri]);

  const retry = React.useCallback((): void => {
    if (!inTauri) return;
    setInfraStatus("starting");
    setBackendStatus("waiting");
    setInfraError(null);
    setBackendError(null);
    void invoke("retry_startup");
  }, [inTauri]);

  return { infraStatus, backendStatus, infraError, backendError, retry };
}
