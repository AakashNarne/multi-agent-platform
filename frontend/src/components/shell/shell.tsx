"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

import { Sidebar } from "@/components/shell/sidebar";
import { Finder } from "@/components/shell/finder";
import { Rail } from "@/components/shell/rail";

/**
 * The app frame: a fixed status rail, a fixed sidebar, and one scrolling work
 * area. The page itself never scrolls (`h-[100dvh]` + `overflow-hidden`), so
 * the rail and the nav are always on screen and it is `<main>` that scrolls.
 *
 * That last detail is load-bearing beyond layout: anime.js's Scroll Observer
 * defaults to the window, which in this shell can never scroll, so every
 * scroll-linked animation resolves this container instead. See
 * lib/motion/scroll.ts.
 *
 * The finder's open state lives here rather than in a store because exactly two
 * things open it — ⌘K and the sidebar button — and both are inside this tree.
 */
export function Shell({ children }: { children: React.ReactNode }): React.ReactElement {
  const [finderOpen, setFinderOpen] = React.useState(false);
  const pathname = usePathname();

  /*
   * Hydration marker.
   *
   * Server-rendered markup is present and focusable long before React attaches
   * its handlers, so a click that lands in that window moves focus and does
   * nothing else. That is invisible to a human — nobody clicks that fast — and
   * perfectly reproducible in a test runner, which is where it showed up: the
   * finder's own specs clicked the button, got focus, and no dialog.
   *
   * Exposing the boundary is better than having every interaction test guess at
   * it with a sleep, so the end-to-end suite waits on this attribute.
   */
  const [hydrated, setHydrated] = React.useState(false);
  React.useEffect(() => setHydrated(true), []);

  // Navigating closes the finder. Without this, following a result leaves the
  // panel open over the screen it just took you to.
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
    <div
      data-hydrated={hydrated ? "true" : undefined}
      className="flex h-[100dvh] flex-col overflow-hidden bg-canvas"
    >
      <Rail />
      <div className="flex min-h-0 flex-1">
        <Sidebar onOpenFinder={openFinder} />
        <main
          data-scroll-root
          className="relative min-h-0 min-w-0 flex-1 overflow-y-auto"
        >
          {children}
        </main>
      </div>
      <Finder open={finderOpen} onClose={closeFinder} />
    </div>
  );
}
