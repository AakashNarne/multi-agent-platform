"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { animate } from "animejs";
import { Search } from "lucide-react";

import {
  NAV_GROUPS,
  destinationFor,
  destinationsIn,
  type Destination,
} from "@/lib/nav/destinations";
import { useAgents, useWorkflows, useTriggers } from "@/lib/api/hooks";
import { motionIsOff, tier } from "@/lib/motion/tiers";
import { staggered } from "@/lib/motion/stagger";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { cn } from "@/lib/utils";

/**
 * The primary way to find anything.
 *
 * Two rules it is built on, both of which came out of the previous sidebar
 * failing them:
 *
 *   1. EVERY destination is visible. No tabs, no overflow menu, no "more".
 *      Eight entries fit on any screen, so hiding any of them buys nothing and
 *      costs the user knowing the capability exists at all.
 *   2. Every entry says what it is FOR on hover, from the same `blurb` the
 *      finder shows. A label like "Tools" is only meaningful to someone who
 *      already knows the product.
 *
 * Counts are live and deliberately only on the things you accumulate — agents,
 * workflows, schedules. A count on "Insights" would be meaningless and a count
 * on "Runs" would tick constantly and pull the eye for no reason.
 */

/** Live count for the entries that have one; undefined for the rest. */
function useCounts(): Record<string, number | undefined> {
  const agents = useAgents();
  const workflows = useWorkflows();
  const triggers = useTriggers();
  return {
    agents: agents.data?.length,
    workflows: workflows.data?.length,
    schedules: triggers.data?.length,
  };
}

function NavItem({
  destination,
  active,
  count,
}: {
  destination: Destination;
  active: boolean;
  count: number | undefined;
}): React.ReactElement {
  const Icon = destination.icon;
  return (
    <Link
      href={destination.href}
      title={destination.blurb}
      aria-current={active ? "page" : undefined}
      data-nav-item
      className={cn(
        "group relative flex items-center gap-2.5 px-3 py-1.5 text-dense transition-colors",
        "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring",
        active
          ? "bg-hover text-foreground"
          : "text-muted hover:bg-hover/60 hover:text-foreground",
      )}
    >
      {/* The active marker is a 2px edge, not a filled pill: it survives a
          theme flip and does not compete with the route's identity hue. */}
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-0 left-0 w-0.5 transition-colors",
          active ? "bg-accent" : "bg-transparent",
        )}
      />
      <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
      <span className="min-w-0 flex-1 truncate">{destination.label}</span>
      {count === undefined ? null : (
        <span className="shrink-0 font-mono text-label text-metadata">{count}</span>
      )}
    </Link>
  );
}

export function Sidebar({
  onOpenFinder,
}: {
  onOpenFinder: () => void;
}): React.ReactElement {
  const pathname = usePathname();
  const active = destinationFor(pathname);
  const counts = useCounts();

  // Boot: the nav assembles rather than appearing. One of the six signature
  // moments — it runs once per mount of the shell, not per navigation.
  const { ref } = useAnimeScope<HTMLElement>((self) => {
    if (motionIsOff()) return;
    const items = self.root?.querySelectorAll("[data-nav-item]");
    if (items === undefined || items.length === 0) return;
    animate(items, {
      opacity: [0, 1],
      x: [-8, 0],
      delay: staggered(),
      ...tier("signature"),
    });
  }, []);

  return (
    <nav
      ref={ref}
      aria-label="Primary"
      className="flex w-52 shrink-0 flex-col border-r border-faint bg-panel"
    >
      {/*
        Search sits above the nav, not in a corner of the header, because it is
        the fallback for everything the nav cannot show: an agent by name, a
        workflow, a tool, a past run. Making it the first thing in the sidebar
        is the difference between a finder people use and one they never notice.
      */}
      <button
        type="button"
        onClick={onOpenFinder}
        className={cn(
          "m-2 flex items-center gap-2 rounded-control border border-faint px-2.5 py-1.5",
          "text-dense text-metadata transition-colors hover:border-border-strong hover:text-muted",
          "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        )}
      >
        <Search className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
        <span className="flex-1 text-left">Find anything</span>
        <kbd className="font-mono text-label">⌘K</kbd>
      </button>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto py-1">
        {NAV_GROUPS.map((group) => {
          const items = destinationsIn(group.id);
          if (items.length === 0) return null;
          return (
            <div key={group.id}>
              {group.label === "" ? null : (
                <h2 className="px-3 pb-1 font-mono text-label uppercase tracking-[0.08em] text-metadata">
                  {group.label}
                </h2>
              )}
              {items.map((destination) => (
                <NavItem
                  key={destination.id}
                  destination={destination}
                  active={active?.id === destination.id}
                  count={counts[destination.id]}
                />
              ))}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
