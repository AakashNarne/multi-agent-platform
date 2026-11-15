"use client";

import * as React from "react";
import { invoke } from "@tauri-apps/api/core";
import { animate, stagger, svg } from "animejs";

import { StatusChip } from "@/components/instrument/status-chip";
import type { Status } from "@/components/runs/run-status";
import { Button } from "@/components/ui/button";
import { EASE, useAnimeScope } from "@/lib/motion";
import { useAppLifecycle, type BackendStatus, type InfraStatus } from "@/lib/tauri/use-app-lifecycle";

import styles from "./startup-overlay.module.css";

/** Where "Install Homebrew" sends the user (opened via the Rust command). */
const HOMEBREW_URL = "https://brew.sh";

type ErrorKind = "infra-missing" | "infra-unavailable" | "infra-failed" | "backend-failed" | null;

const HEADLINE: Record<Exclude<ErrorKind, null>, string> = {
  "infra-missing": "Homebrew is needed to run the local services",
  "infra-unavailable": "The database or cache didn’t start",
  "infra-failed": "Couldn’t start the local services",
  "backend-failed": "The local engine didn’t start",
};

const RECOVERY: Record<Exclude<ErrorKind, null>, string> = {
  "infra-missing": "Install Homebrew, then press Retry. It installs PostgreSQL and Redis for you.",
  "infra-unavailable": "Another copy may already be running, or a port is taken. Quit other copies and press Retry.",
  "infra-failed": "Homebrew reported the error below. Fix what it names, then press Retry.",
  "backend-failed": "The last lines of its log are below. Press Retry; if it fails again, restart the app.",
};

function infraLine(s: InfraStatus): { status: Status; word: string } {
  switch (s) {
    case "ready":
      return { status: "ok", word: "Ready" };
    case "starting":
    case "browser":
      return { status: "running", word: "Starting" };
    case "missing":
      return { status: "failed", word: "Homebrew missing" };
    case "unavailable":
    case "failed":
      return { status: "failed", word: "Didn’t start" };
  }
}

function backendLine(s: BackendStatus): { status: Status; word: string } {
  switch (s) {
    case "ready":
      return { status: "ok", word: "Ready" };
    case "starting":
      return { status: "running", word: "Starting" };
    case "waiting":
    case "browser":
      return { status: "queued", word: "Waiting" };
    case "failed":
      return { status: "failed", word: "Didn’t start" };
  }
}

/**
 * Desktop-shell splash: covers the app while the Rust host brings the local
 * services (PostgreSQL, Redis) and the backend up, then fades out. A product
 * mark dial draws itself in the centre, with one status line per service
 * underneath. Renders nothing at all in a plain browser session. On failure it
 * names the real cause per failure path (Homebrew missing / brew stderr /
 * backend log tail) and how to recover.
 */
export function StartupOverlay(): React.ReactElement | null {
  const { infraStatus, backendStatus, infraError, backendError, retry } = useAppLifecycle();
  const [gone, setGone] = React.useState(false);

  // SSR and the first client render both return null, so the server HTML and
  // the first client HTML agree; anything Tauri-dependent paints after mount.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);

  const ready = infraStatus === "ready" && backendStatus === "ready";

  // Unmount after the fade completes (--dur-long = 640ms).
  React.useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => setGone(true), 700);
    return () => window.clearTimeout(t);
  }, [ready]);

  const visible = mounted && infraStatus !== "browser" && !gone;

  const root = useAnimeScope<HTMLDivElement>(
    ({ reduced }) => {
      if (reduced || !visible) return;
      animate(svg.createDrawable("[data-draw]"), {
        draw: ["0 0", "0 1"],
        duration: 900,
        delay: stagger(8),
        ease: EASE.out,
      });
      animate("[data-line]", {
        opacity: [0, 1],
        y: [6, 0],
        duration: 500,
        delay: stagger(90, { start: 500 }),
        ease: EASE.out,
      });
    },
    [visible],
  );

  if (!visible) return null;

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

  const infra = infraLine(infraStatus);
  const backend = backendLine(backendStatus);

  return (
    <div
      ref={root}
      className={styles.overlay}
      data-ground="charcoal"
      data-ready={ready ? "true" : undefined}
      role="status"
      aria-live="polite"
      aria-label={ready ? "Agent Platform is ready" : "Agent Platform is starting"}
    >
      <div className={styles.column}>
        <MarkDial spinning={!ready && errorKind === null} />
        <p className={styles.product}>Agent Platform</p>

        <ul className={styles.lines}>
          <li data-line className={styles.line}>
            <span className={styles.service}>
              Database and cache
              <span className={styles.detail}>PostgreSQL, Redis</span>
            </span>
            <StatusChip status={infra.status}>{infra.word}</StatusChip>
          </li>
          <li data-line className={styles.line}>
            <span className={styles.service}>
              Local engine
              <span className={styles.detail}>Runs your agents</span>
            </span>
            <StatusChip status={backend.status}>{backend.word}</StatusChip>
          </li>
        </ul>

        {errorKind !== null ? (
          <StartupError
            kind={errorKind}
            detail={errorKind === "backend-failed" ? backendError : infraError}
            onRetry={retry}
          />
        ) : null}
      </div>
    </div>
  );
}

const MC = 60;
const TICKS = Array.from({ length: 48 }, (_, i) => i);

/** The product mark: a 24-hour dial whose ticks and hand draw themselves. */
function MarkDial({ spinning }: { spinning: boolean }): React.ReactElement {
  return (
    <svg className={styles.mark} viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
      <circle data-draw cx={MC} cy={MC} r={54} className={styles.ring} />
      {TICKS.map((i) => {
        const a = (i / 48) * Math.PI * 2 - Math.PI / 2;
        const major = i % 12 === 0;
        const hour = i % 2 === 0;
        const r0 = major ? 40 : hour ? 44 : 46;
        return (
          <line
            key={i}
            data-draw
            x1={MC + r0 * Math.cos(a)}
            y1={MC + r0 * Math.sin(a)}
            x2={MC + 49 * Math.cos(a)}
            y2={MC + 49 * Math.sin(a)}
            className={major ? styles.tickMajor : styles.tick}
          />
        );
      })}
      <g className={spinning ? styles.handSpin : styles.hand}>
        <line data-draw x1={MC} y1={MC + 6} x2={MC} y2={MC - 38} className={styles.handLine} />
      </g>
      <circle cx={MC} cy={MC} r={3} className={styles.hub} />
    </svg>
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
  // infra/backend failures carry raw stderr / a log tail; show it in a
  // scrollable mono block. Missing/unavailable carry a friendly sentence.
  const isLogDetail = kind === "infra-failed" || kind === "backend-failed";

  return (
    <div className={styles.error} role="alert">
      <p className={styles.errorTitle}>{HEADLINE[kind]}</p>
      <p className={styles.errorFix}>{RECOVERY[kind]}</p>

      {detail ? (
        isLogDetail ? (
          <pre className={styles.log}>{detail}</pre>
        ) : (
          <p className={styles.errorFix}>{detail}</p>
        )
      ) : null}

      <div className={styles.errorActions}>
        {kind === "infra-missing" ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void invoke("open_external", { url: HOMEBREW_URL })}
          >
            Install Homebrew
          </Button>
        ) : null}
        <Button variant="default" size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    </div>
  );
}
