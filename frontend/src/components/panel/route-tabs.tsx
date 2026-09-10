"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { animate, utils } from "animejs";

import { cn } from "@/lib/utils";
import { hueBg, type RouteHue } from "@/components/panel/route";
import { motionIsOff, tier } from "@/lib/motion/tiers";
import { useIsomorphicLayoutEffect } from "@/lib/motion/use-isomorphic-layout-effect";

/**
 * The tab strip that sits at the top of a route holding more than one view.
 *
 * Tabs, not routes, for a sub-split: "your agents" and "the gallery you install
 * them from" are two views of one place, and making them two sidebar entries is
 * what produced an eight-item navigation with "Agents" and "My agents" in it.
 *
 * Selection lives in the URL (`?tab=`) rather than in component state so a tab
 * is linkable, survives a refresh, and gives the old routes somewhere to
 * redirect to — `/tools` becomes `/agents?tab=tools` rather than a dead end.
 *
 * The underline is one element that moves, the same device the sidebar's marker
 * uses: measure the active tab, animate to it, and jump instead of sliding on
 * first paint, where there is no previous position to travel from.
 */

export interface RouteTab {
  /** URL value and React key. */
  id: string;
  label: string;
}

export function RouteTabs({
  tabs,
  value,
  hue,
  onChange,
  className,
}: {
  tabs: readonly RouteTab[];
  value: string;
  hue: RouteHue;
  onChange: (id: string) => void;
  className?: string;
}): React.ReactElement {
  const listRef = React.useRef<HTMLDivElement>(null);
  const markerRef = React.useRef<HTMLSpanElement>(null);
  const placed = React.useRef(false);

  useIsomorphicLayoutEffect(() => {
    const list = listRef.current;
    const marker = markerRef.current;
    if (list === null || marker === null) return;

    const tab = list.querySelector<HTMLButtonElement>(`[data-tab="${value}"]`);
    if (tab === null) return;

    const left = tab.offsetLeft;
    const width = tab.offsetWidth;

    if (!placed.current || motionIsOff()) {
      utils.set(marker, { translateX: left, width, opacity: 1 });
      placed.current = true;
      return;
    }

    animate(marker, { translateX: left, width, ...tier("morph") });
  }, [value, tabs]);

  return (
    <div
      className={cn(
        "flex shrink-0 items-stretch gap-1 border-b border-faint bg-panel px-3",
        className,
      )}
      role="tablist"
    >
      <div ref={listRef} className="relative flex items-stretch gap-1">
        <span
          ref={markerRef}
          aria-hidden
          className={cn(
            "pointer-events-none absolute bottom-0 left-0 h-0.5 opacity-0",
            hueBg(hue),
          )}
        />

        {tabs.map((tab) => {
          const active = tab.id === value;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-tab={tab.id}
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={cn(
                "flex h-11 items-center px-3 text-dense",
                "transition-colors duration-motion-standard ease-morph",
                "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring",
                active
                  ? "text-foreground"
                  : "text-muted hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * `?tab=` as state. Returns the current tab (falling back to the first one for
 * an absent or unrecognised value) and a setter that replaces the entry rather
 * than pushing, so the browser's back button leaves the route instead of
 * walking back through every tab the operator looked at.
 */
export function useTabParam(tabs: readonly RouteTab[]): [string, (id: string) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const fallback = tabs[0]?.id ?? "";
  const raw = params.get("tab");
  const value = tabs.some((t) => t.id === raw) && raw !== null ? raw : fallback;

  const setValue = React.useCallback(
    (id: string): void => {
      const next = new URLSearchParams(params.toString());
      if (id === fallback) next.delete("tab");
      else next.set("tab", id);
      const query = next.toString();
      router.replace(query === "" ? pathname : `${pathname}?${query}`, {
        scroll: false,
      });
    },
    [fallback, params, pathname, router],
  );

  return [value, setValue];
}
