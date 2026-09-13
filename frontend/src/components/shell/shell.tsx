"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

import { Sidebar } from "@/components/shell/sidebar";
import { Finder } from "@/components/shell/finder";
import { Rail } from "@/components/shell/rail";

/**
 * The app frame: a status rail, the primary navigation, and the work area.
 * The fixed-viewport layout went with the design reset, so the document
 * scrolls normally.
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
    >
      <Rail />
      <div>
        <Sidebar onOpenFinder={openFinder} />
        <main
          data-scroll-root
        >
          {children}
        </main>
      </div>
      <Finder open={finderOpen} onClose={closeFinder} />
    </div>
  );
}
