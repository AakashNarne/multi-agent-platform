"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

import { BackendDown, TopBar } from "@/components/shell/top-bar";
import { Finder } from "@/components/shell/finder";

import styles from "./shell.module.css";

/**
 * The app frame: one top bar, then the work area. The finder's open state
 * lives here because exactly two things open it (⌘K and the bar's button).
 */
export function Shell({ children }: { children: React.ReactNode }): React.ReactElement {
  const [finderOpen, setFinderOpen] = React.useState(false);
  const pathname = usePathname();

  // The e2e suite waits on this: clicks before hydration only move focus.
  const [hydrated, setHydrated] = React.useState(false);
  React.useEffect(() => setHydrated(true), []);

  React.useEffect(() => {
    if ("__TAURI_INTERNALS__" in window) document.documentElement.dataset.tauri = "";
  }, []);

  React.useEffect(() => {
    setFinderOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setFinderOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openFinder = React.useCallback(() => setFinderOpen(true), []);
  const closeFinder = React.useCallback(() => setFinderOpen(false), []);

  return (
    <div className={styles.frame} data-hydrated={hydrated ? "true" : undefined}>
      <TopBar onOpenFinder={openFinder} />
      <BackendDown />
      <main className={styles.main} data-scroll-root>
        {children}
      </main>
      <Finder open={finderOpen} onClose={closeFinder} />
    </div>
  );
}
