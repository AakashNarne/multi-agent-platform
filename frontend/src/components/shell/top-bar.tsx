"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { DESTINATIONS, destinationFor } from "@/lib/nav/destinations";
import { useAgents, useHealth, useRuns, useTriggers, useWorkflows } from "@/lib/api/hooks";

import styles from "./shell.module.css";

type AppearanceMode = "system" | "dark" | "light";

function AppearanceControl(): React.ReactElement {
  const [mode, setMode] = React.useState<AppearanceMode>("dark");
  const modeRef = React.useRef<AppearanceMode>("dark");

  const apply = React.useCallback((selected: AppearanceMode): void => {
    const resolved = selected === "system"
      ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
      : selected;
    document.documentElement.dataset.theme = resolved;
  }, []);

  React.useEffect(() => {
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem("agent-platform-theme-mode");
    } catch {
      // Private browsing may disable local storage; dark remains the default.
    }
    const initial: AppearanceMode = saved === "system" || saved === "light" || saved === "dark" ? saved : "dark";
    modeRef.current = initial;
    setMode(initial);
    apply(initial);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = (): void => {
      if (modeRef.current === "system") apply("system");
    };
    media.addEventListener("change", onSystemChange);
    return () => media.removeEventListener("change", onSystemChange);
  }, [apply]);

  const onChange = (event: React.ChangeEvent<HTMLSelectElement>): void => {
    const selected = event.currentTarget.value as AppearanceMode;
    modeRef.current = selected;
    setMode(selected);
    try {
      window.localStorage.setItem("agent-platform-theme-mode", selected);
    } catch {
      // The theme still applies for this session when storage is unavailable.
    }
    apply(selected);
  };

  return (
    <select className={styles.appearance} aria-label="Appearance" value={mode} onChange={onChange}>
      <option value="system">System</option>
      <option value="dark">Dark</option>
      <option value="light">Light</option>
    </select>
  );
}

/**
 * Trig results can differ in the last float digit between Node (SSR) and the
 * browser, which React 19 reports as a hydration attribute mismatch. Three
 * decimals is far below a device pixel at this size.
 */
const r3 = (n: number): number => Math.round(n * 1000) / 1000;

/** The product mark: a small dial with one rust tick at the top. */
export function Mark({ className }: { className?: string }): React.ReactElement {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const r0 = i % 3 === 0 ? 6.6 : 8;
        return (
          <line
            key={i}
            x1={r3(12 + r0 * Math.sin(a))}
            y1={r3(12 - r0 * Math.cos(a))}
            x2={r3(12 + 9.4 * Math.sin(a))}
            y2={r3(12 - 9.4 * Math.cos(a))}
            stroke={i === 0 ? "var(--rust)" : "currentColor"}
            strokeWidth={i === 0 ? 1.8 : 1}
          />
        );
      })}
      <line x1="12" y1="12" x2="16.2" y2="8.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </svg>
  );
}

/**
 * The one bar at the top: where you can go, how to find anything, and whether
 * the machine underneath is working. Every destination stays visible.
 */
export function TopBar({ onOpenFinder }: { onOpenFinder: () => void }): React.ReactElement {
  const pathname = usePathname();
  const active = destinationFor(pathname);
  const agents = useAgents();
  const workflows = useWorkflows();
  const triggers = useTriggers();
  const health = useHealth();
  const running = useRuns({ status: "running", limit: 20 });

  const counts: Record<string, number | undefined> = {
    agents: agents.data?.length,
    workflows: workflows.data?.length,
    schedules: triggers.data?.length,
  };
  const live = running.data?.length ?? 0;
  const up = health.isSuccess;

  return (
    <header className={styles.bar} data-tauri-drag-region>
      <Link href="/" className={styles.mark} aria-label="Agent Platform, overview">
        <Mark className={styles.markGlyph} />
        <span>Agent Platform</span>
      </Link>

      <nav aria-label="Primary" className={styles.nav}>
        {DESTINATIONS.map((d) => (
          <Link
            key={d.id}
            href={d.href}
            title={d.blurb}
            aria-current={active?.id === d.id ? "page" : undefined}
            className={styles.navItem}
            data-nav-item
          >
            <span>{d.label}</span>
            {d.id === "runs" && live > 0 ? (
              <>
                <span className={styles.liveDot} aria-hidden="true" />
                <span className="sr-only">{live} running</span>
              </>
            ) : counts[d.id] !== undefined ? (
              <span className={styles.count}>{counts[d.id]}</span>
            ) : null}
          </Link>
        ))}
      </nav>

      <div className={styles.right}>
        <button type="button" onClick={onOpenFinder} className={styles.find}>
          <span className={styles.findLabel}>Find anything</span>
          <kbd>⌘K</kbd>
        </button>
        <AppearanceControl />
        <span className={styles.vitals} title={up ? "Backend is answering" : "Backend is not answering"}>
          <span className={`${styles.vitalDot} ${up ? "" : styles.vitalDown}`} aria-hidden="true" />
          <span>{health.isPending ? "Connecting" : up ? "Local engine on" : "Engine offline"}</span>
        </span>
        <Link href="/agents?new=1" className={styles.newAgent}>
          New agent
        </Link>
      </div>
    </header>
  );
}

/** Shown under the bar when the backend stops answering, with the fix. */
export function BackendDown(): React.ReactElement | null {
  const health = useHealth();
  if (!health.isError) return null;
  return (
    <div className={styles.down} role="status">
      <strong>The local engine isn’t answering.</strong>
      <span>
        Start it with <code>uvicorn app.main:app</code> in <code>backend/</code>, or relaunch the app. This page
        reconnects on its own.
      </span>
    </div>
  );
}
