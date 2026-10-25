"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import styles from "@/components/panel/panel.module.css";

/**
 * The tab strip at the top of a route holding more than one view.
 *
 * Tabs, not routes, for a sub-split: "your agents" and "the gallery you install
 * them from" are two views of one place. Selection lives in the URL (`?tab=`)
 * rather than in component state so a tab is linkable, survives a refresh, and
 * gives the old routes somewhere to redirect to.
 *
 * The sliding underline was visual and was removed in the design reset; the
 * active tab is carried by `aria-selected` alone now.
 */

export interface RouteTab {
  /** URL value and React key. */
  id: string;
  label: string;
}

export function RouteTabs({
  tabs,
  value,
  onChange,
}: {
  tabs: readonly RouteTab[];
  value: string;
  onChange: (id: string) => void;
}): React.ReactElement {
  return (
    <div role="tablist" className={styles.tabs}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          className={styles.tab}
          data-tab={tab.id}
          aria-selected={tab.id === value}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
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
