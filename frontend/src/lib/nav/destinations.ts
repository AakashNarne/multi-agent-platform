/**
 * Every place in the app, in one list.
 *
 * THE PROBLEM THIS SOLVES. The previous IA had five nav entries but nine
 * capabilities, because `/agents` hid three behind tabs (`?tab=yours`,
 * `?tab=browse`, `?tab=tools`) and `/activity` hid two more. A capability
 * behind a tab is not findable: it has no place in the nav, nothing links to
 * it, the finder cannot offer it, and you have to already know it exists to
 * reach it. Tabs are a fine way to switch between views OF ONE THING; they are
 * a bad way to store separate things.
 *
 * So every capability is now an addressable destination, and this file is the
 * single source of truth for the set. The sidebar, the ⌘K finder, the
 * breadcrumb and the sitemap all read from here — which means a new capability
 * cannot be added without appearing in all four, and cannot be added without a
 * `blurb` explaining what it is. That constraint is the actual feature.
 *
 * `keywords` exist because people search for what they want to DO, not for
 * what the screen is called: someone looking for "cron" should land on
 * Schedules, and someone looking for "prompt" should land on Agents.
 */

import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Blocks,
  Bot,
  CalendarClock,
  ChartNoAxesColumn,
  LayoutDashboard,
  Library,
  Workflow,
} from "lucide-react";

/** Which band of the sidebar a destination sits in. */
export type NavGroup = "overview" | "build" | "observe" | "automate";

export interface Destination {
  /** Stable id, also the finder's key. */
  id: string;
  href: string;
  /** Sidebar label. One or two words — this is scanned, not read. */
  label: string;
  /** One line, shown in the finder and on the sitemap. Say what it is FOR. */
  blurb: string;
  icon: LucideIcon;
  group: NavGroup;
  /** Alternative words someone might search for. Lowercase. */
  keywords: readonly string[];
}

export const NAV_GROUPS: ReadonlyArray<{ id: NavGroup; label: string }> = [
  { id: "overview", label: "" },
  { id: "build", label: "build" },
  { id: "observe", label: "observe" },
  { id: "automate", label: "automate" },
];

export const DESTINATIONS: readonly Destination[] = [
  {
    id: "overview",
    href: "/",
    label: "Overview",
    blurb: "What this install is doing right now, and whether it is healthy.",
    icon: LayoutDashboard,
    group: "overview",
    keywords: ["home", "dashboard", "status", "health", "start"],
  },
  {
    id: "agents",
    href: "/agents",
    label: "Agents",
    blurb: "The agents you have configured — create, edit, run, and inspect memory.",
    icon: Bot,
    group: "build",
    keywords: ["agent", "prompt", "instructions", "role", "model", "memory", "new"],
  },
  {
    id: "library",
    href: "/library",
    label: "Library",
    blurb: "Prebuilt agents you can try and install into this workspace.",
    icon: Library,
    group: "build",
    keywords: ["template", "prebuilt", "gallery", "examples", "install", "browse"],
  },
  {
    id: "tools",
    href: "/tools",
    label: "Tools",
    blurb: "Every capability an agent can be granted, and who holds each one.",
    icon: Blocks,
    group: "build",
    keywords: ["capability", "permission", "grant", "web search", "python", "sql", "file"],
  },
  {
    id: "workflows",
    href: "/workflows",
    label: "Workflows",
    blurb: "Multi-agent graphs — build them on a canvas and run them.",
    icon: Workflow,
    group: "build",
    keywords: ["graph", "dag", "pipeline", "chain", "canvas", "nodes", "builder"],
  },
  {
    id: "runs",
    href: "/runs",
    label: "Runs",
    blurb: "Every execution, live and historical, with its full transcript.",
    icon: Activity,
    group: "observe",
    keywords: ["history", "log", "transcript", "execution", "activity", "failed", "cancel"],
  },
  {
    id: "insights",
    href: "/insights",
    label: "Insights",
    blurb: "Throughput, token spend and failure rate over time.",
    icon: ChartNoAxesColumn,
    group: "observe",
    keywords: ["charts", "metrics", "monitoring", "tokens", "cost", "graphs", "stats"],
  },
  {
    id: "schedules",
    href: "/schedules",
    label: "Schedules",
    blurb: "Cron and webhook triggers that start runs without you.",
    icon: CalendarClock,
    group: "automate",
    keywords: ["trigger", "cron", "webhook", "timer", "automation", "recurring"],
  },
];

/** The destination whose href best matches a pathname, or undefined. */
export function destinationFor(pathname: string): Destination | undefined {
  // Longest href first, so "/workflows/abc" resolves to Workflows rather than
  // to Overview, whose "/" prefixes everything.
  return [...DESTINATIONS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((d) => pathname === d.href || pathname.startsWith(`${d.href}/`));
}

export function destinationsIn(group: NavGroup): Destination[] {
  return DESTINATIONS.filter((d) => d.group === group);
}
