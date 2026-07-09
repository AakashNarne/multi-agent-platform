"use client";

import * as React from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

import { env } from "@/lib/env";

export type DockerStatus =
  | "browser"
  | "starting"
  | "ready"
  | "failed"
  | "unavailable";
export type BackendStatus = "browser" | "waiting" | "starting" | "ready" | "failed";

export interface AppLifecycle {
  dockerStatus: DockerStatus;
  backendStatus: BackendStatus;
  dockerError: string | null;
  backendError: string | null;
  /** Re-runs the host startup sequence (Docker + backend). */
  retry: () => void;
}

/**
 * Subscribes to the lifecycle events the Rust host emits. Outside a Tauri
 * webview (plain `pnpm dev` in a browser) both statuses are "browser" and
 * nothing is subscribed — the browser workflow is untouched.
 */
export function useAppLifecycle(): AppLifecycle {
  const inTauri = React.useMemo(() => isTauri(), []);
  const [dockerStatus, setDockerStatus] = React.useState<DockerStatus>(
    inTauri ? "starting" : "browser",
  );
  const [backendStatus, setBackendStatus] = React.useState<BackendStatus>(
    inTauri ? "waiting" : "browser",
  );
  const [dockerError, setDockerError] = React.useState<string | null>(null);
  const [backendError, setBackendError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!inTauri) return;
    let cancelled = false;
    const unlisteners: UnlistenFn[] = [];
    const on = (event: string, cb: (msg: string) => void): void => {
      void listen<string>(event, (e) => cb(e.payload)).then((un) => {
        // If we already unmounted before listen() resolved, detach immediately
        // so we don't leak a live listener past the effect's lifetime.
        if (cancelled) un();
        else unlisteners.push(un);
      });
    };

    on("docker:starting", () => {
      setDockerStatus("starting");
      setDockerError(null);
    });
    on("docker:ready", () => setDockerStatus("ready"));
    on("docker:failed", (msg) => {
      setDockerStatus("failed");
      setDockerError(msg);
    });
    on("docker:unavailable", (msg) => {
      setDockerStatus("unavailable");
      setDockerError(msg);
    });
    on("backend:starting", () => {
      setBackendStatus("starting");
      setBackendError(null);
    });
    on("backend:ready", () => setBackendStatus("ready"));
    on("backend:failed", (msg) => {
      setBackendStatus("failed");
      setBackendError(msg);
    });

    // Recover from the subscribe-after-emit race. The Rust host starts the
    // sequence in setup() and emits docker:*/backend:* from a worker thread;
    // on a warm start (Docker + backend already up) the whole sequence can
    // finish and emit docker:ready + backend:ready *before* this webview has
    // attached the listeners above. Tauri events aren't replayed, so those
    // would be missed and the splash would hang. A 200 from the backend health
    // endpoint means both Docker and the backend are up, so we promote to
    // ready regardless of whether the events were seen. This only ever
    // promotes to ready — failure states stay owned by the docker:failed /
    // backend:failed events. Same URL the app uses (env.apiUrl), so it rides
    // the CORS origin the backend already allows.
    const healthUrl = `${env.apiUrl}/api/v1/health`;
    let poll: number | undefined;
    let attempts = 0;
    // ~120s at 1.5s — comfortably covers a cold Docker(≤60s)+backend(≤30s) start.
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
        const res = await fetch(healthUrl, { cache: "no-store" });
        if (!cancelled && res.ok) {
          setDockerStatus("ready");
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
    setDockerStatus("starting");
    setBackendStatus("waiting");
    setDockerError(null);
    setBackendError(null);
    void invoke("retry_startup");
  }, [inTauri]);

  return { dockerStatus, backendStatus, dockerError, backendError, retry };
}
