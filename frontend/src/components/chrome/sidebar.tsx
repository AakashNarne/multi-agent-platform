"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Bot,
  Workflow as WorkflowIcon,
  Activity,
  Zap,
  PanelLeftClose,
  PanelLeftOpen,
  type LucideIcon,
} from "lucide-react";
import { animate, utils } from "animejs";

import { cn } from "@/lib/utils";
import { hueText, type RouteHue } from "@/components/panel/route";
import { motionIsOff, tier } from "@/lib/motion/tiers";
import { useIsomorphicLayoutEffect } from "@/lib/motion/use-isomorphic-layout-effect";
import {
  useAgents,
  useRuns,
  useTriggers,
  useWorkflows,
} from "@/lib/api/hooks";

/**
 * The left edge: five destinations, each with its name written next to it.
 *
 * This replaces a 48px glyph-only rail. The rail was defensible as density —
 * it spent no width restating what an icon says — but it was wrong about what
 * an icon says to someone who has not used the product before. Eight
 * destinations, no visible text, two of them ("Agents" and "My agents")
 * distinguished only by which of two similar glyphs you hovered: the fastest
 * way to make a person feel the app is hiding things from them.
 *
 * So: five destinations, permanent labels, and a collapse control for the
 * operator who genuinely wants the width back. Collapsed is 56px and keeps the
 * glyphs; it is a deliberate choice rather than the default state.
 *
 * The active marker is one element that moves, not one per item that fades —
 * the same measure-and-animate device the rail used, kept because it already
 * handles first paint, the unmatched route, and motion being off. What changed
 * is what it looks like: a rounded surface the item sits on, not a 2px edge.
 *
 * Counts are reads of the same TanStack cache the routes use, so they cost no
 * extra requests, and a destination with nothing meaningful to count shows
 * nothing rather than a zero.
 */

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  hue: RouteHue;
  /** Which live count, if any, belongs next to this name. */
  count?: "agents" | "workflows" | "runs" | "automations";
}

const NAV: readonly NavItem[] = [
  { href: "/", label: "Home", icon: Home, hue: 1 },
  { href: "/agents", label: "Agents", icon: Bot, hue: 2, count: "agents" },
  {
    href: "/workflows",
    label: "Workflows",
    icon: WorkflowIcon,
    hue: 3,
    count: "workflows",
  },
  { href: "/activity", label: "Activity", icon: Activity, hue: 4, count: "runs" },
  {
    href: "/automations",
    label: "Automations",
    icon: Zap,
    hue: 5,
    count: "automations",
  },
];

const COLLAPSE_KEY = "map:sidebar-collapsed";

export function Sidebar(): React.ReactElement {
  const pathname = usePathname();

  const agents = useAgents();
  const workflows = useWorkflows();
  const triggers = useTriggers();
  const activeRuns = useRuns({ status: "running", hours: 24, limit: 100 });

  const counts: Record<NonNullable<NavItem["count"]>, number | null> = {
    agents: agents.data?.length ?? null,
    workflows: workflows.data?.length ?? null,
    runs: activeRuns.data?.length ?? null,
    automations: triggers.data?.filter((t) => t.enabled).length ?? null,
  };

  // Expanded is the default and the server-rendered state; the stored
  // preference is adopted after mount so the markup the server sent and the
  // markup React hydrates agree.
  const [collapsed, setCollapsed] = React.useState(false);
  React.useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      /* private mode — stay expanded */
    }
  }, []);

  const toggle = (): void => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* nothing to persist to */
      }
      return next;
    });
  };

  const listRef = React.useRef<HTMLUListElement>(null);
  const markerRef = React.useRef<HTMLSpanElement>(null);
  const placed = React.useRef(false);

  const activeHref = React.useMemo(() => {
    const match = NAV.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href),
    );
    return match?.href ?? null;
  }, [pathname]);

  useIsomorphicLayoutEffect(() => {
    const list = listRef.current;
    const marker = markerRef.current;
    if (list === null || marker === null) return;

    if (activeHref === null) {
      utils.set(marker, { opacity: 0 });
      placed.current = false;
      return;
    }

    const item = list.querySelector<HTMLLIElement>(
      `[data-nav-item="${activeHref}"]`,
    );
    if (item === null) return;

    const top = item.offsetTop;
    const height = item.offsetHeight;

    // First placement, and any return from an unmatched route, jumps: there is
    // no previous position to travel from, and sliding in from y=0 would read
    // as the marker falling into place.
    if (!placed.current || motionIsOff()) {
      utils.set(marker, { translateY: top, height, opacity: 1 });
      placed.current = true;
      return;
    }

    animate(marker, { translateY: top, height, ...tier("morph") });
  }, [activeHref, collapsed]);

  return (
    <nav
      aria-label="Primary navigation"
      data-collapsed={collapsed ? "" : undefined}
      className={cn(
        "relative flex shrink-0 flex-col border-r border-faint bg-panel p-2",
        "transition-[width] duration-motion-morph ease-morph",
        collapsed ? "w-14" : "w-56",
      )}
    >
      <div className="relative">
        {/* Sibling of the list, not a child: a <ul> may only contain <li>. */}
        <span
          ref={markerRef}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 rounded-control bg-elevated opacity-0 shadow-contact"
        />

        <ul ref={listRef} className="relative flex flex-col gap-0.5">
          {NAV.map((item) => {
            const active = item.href === activeHref;
            const Icon = item.icon;
            const count = item.count ? counts[item.count] : null;
            return (
              <li key={item.href} data-nav-item={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "group relative flex h-10 items-center gap-3 rounded-control px-2.5 text-dense",
                    "transition-colors duration-motion-standard ease-morph",
                    "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                    active
                      ? hueText(item.hue)
                      : "text-secondary hover:bg-hover hover:text-foreground",
                  )}
                >
                  <Icon
                    className="size-[18px] shrink-0"
                    strokeWidth={active ? 2 : 1.75}
                  />

                  {/*
                    The label is removed from the tree when collapsed rather
                    than hidden with opacity: a screen reader reading five
                    invisible names next to five visible glyphs is worse than
                    the accessible name the title/aria pair already gives.
                  */}
                  {collapsed ? null : (
                    <>
                      <span className="min-w-0 flex-1 truncate">
                        {item.label}
                      </span>
                      {count !== null && count > 0 ? (
                        <span className="shrink-0 font-mono text-label tabular-nums text-metadata">
                          {count > 99 ? "99+" : count}
                        </span>
                      ) : null}
                    </>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex-1" />

      <button
        type="button"
        onClick={toggle}
        aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
        className={cn(
          "flex h-8 items-center gap-3 rounded-control px-2.5 text-secondary",
          "transition-colors duration-motion-standard ease-morph",
          "hover:bg-hover hover:text-foreground",
          "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        )}
      >
        {collapsed ? (
          <PanelLeftOpen className="size-4 shrink-0" strokeWidth={1.75} />
        ) : (
          <PanelLeftClose className="size-4 shrink-0" strokeWidth={1.75} />
        )}
        {collapsed ? null : <span className="text-dense">Collapse</span>}
      </button>
    </nav>
  );
}
