"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";


import {
  NAV_GROUPS,
  destinationFor,
  destinationsIn,
  type Destination,
} from "@/lib/nav/destinations";
import { useAgents, useWorkflows, useTriggers } from "@/lib/api/hooks";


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
  return (
    <Link
      href={destination.href}
      title={destination.blurb}
      aria-current={active ? "page" : undefined}
      data-nav-item
    >
      <span>{destination.label}</span>
      {count === undefined ? null : <span> {count}</span>}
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

  return (
    <nav aria-label="Primary">
      {/*
        Search sits above the nav, not in a corner of the header, because it is
        the fallback for everything the nav cannot show: an agent by name, a
        workflow, a tool, a past run. Making it the first thing in the sidebar
        is the difference between a finder people use and one they never notice.
      */}
      <button type="button" onClick={onOpenFinder}>
        <span>Find anything</span> <kbd>⌘K</kbd>
      </button>

      <div>
        {NAV_GROUPS.map((group) => {
          const items = destinationsIn(group.id);
          if (items.length === 0) return null;
          return (
            <div key={group.id}>
              {group.label === "" ? null : (
                <h2>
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
