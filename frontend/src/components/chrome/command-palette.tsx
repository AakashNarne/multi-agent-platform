"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Home,
  Bot,
  Workflow as WorkflowIcon,
  Activity,
  Zap,
  Wrench,
  Search,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useAgents, useWorkflows } from "@/lib/api/hooks";

/**
 * ⌘K. Everywhere to go and everything to open, in one list you can type at.
 *
 * This is the backstop for the discoverability problem, not the fix for it —
 * the fix is that the primary action of a screen is a button on that screen.
 * What the palette adds is the other half: an operator who knows the name of
 * the thing they want should never have to know which screen it lives on.
 *
 * Deliberately not built on cmdk. The whole surface is a filtered list with
 * arrow keys and an Enter handler, and the dependency would buy nothing the
 * ~40 lines below do not already do.
 *
 * Entries are destinations and named things today. Each route's primary action
 * joins the list as that route is rebuilt, so that "New agent" is one entry
 * pointing at one implementation rather than a second, parallel way to create
 * an agent.
 */

interface Entry {
  id: string;
  label: string;
  /** Second line — what this is, when the label alone is a bare name. */
  hint?: string;
  icon: LucideIcon;
  href: string;
}

const DESTINATIONS: readonly Entry[] = [
  { id: "nav:home", label: "Home", icon: Home, href: "/" },
  { id: "nav:agents", label: "Agents", icon: Bot, href: "/agents" },
  {
    id: "nav:browse",
    label: "Browse pre-built agents",
    icon: Bot,
    href: "/agents?tab=browse",
  },
  {
    id: "nav:tools",
    label: "What agents can do",
    icon: Wrench,
    href: "/agents?tab=tools",
  },
  {
    id: "nav:workflows",
    label: "Workflows",
    icon: WorkflowIcon,
    href: "/workflows",
  },
  { id: "nav:activity", label: "Activity", icon: Activity, href: "/activity" },
  {
    id: "nav:charts",
    label: "Charts",
    icon: Activity,
    href: "/activity?tab=charts",
  },
  {
    id: "nav:automations",
    label: "Automations",
    icon: Zap,
    href: "/automations",
  },
];

export function CommandPalette(): React.ReactElement {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [cursor, setCursor] = React.useState(0);

  const agents = useAgents();
  const workflows = useWorkflows();

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key.toLowerCase() !== "k") return;
      if (!event.metaKey && !event.ctrlKey) return;
      event.preventDefault();
      setOpen((prev) => !prev);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const entries = React.useMemo<readonly Entry[]>(() => {
    const named: Entry[] = [
      ...(agents.data ?? []).map((agent) => ({
        id: `agent:${agent.id}`,
        label: agent.name,
        hint: "Agent",
        icon: Bot,
        href: "/agents",
      })),
      ...(workflows.data ?? []).map((workflow) => ({
        id: `workflow:${workflow.id}`,
        label: workflow.name,
        hint: "Workflow",
        icon: WorkflowIcon,
        href: `/workflows/${workflow.id}`,
      })),
    ];
    return [...DESTINATIONS, ...named];
  }, [agents.data, workflows.data]);

  const matches = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle === "") return entries;
    return entries.filter((entry) =>
      `${entry.label} ${entry.hint ?? ""}`.toLowerCase().includes(needle),
    );
  }, [entries, query]);

  // A filtered list whose cursor stays where it was points at a different row
  // than the one that is highlighted.
  React.useEffect(() => setCursor(0), [query]);

  const go = (entry: Entry | undefined): void => {
    if (entry === undefined) return;
    setOpen(false);
    setQuery("");
    router.push(entry.href);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((c) => Math.min(c + 1, matches.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(matches[cursor]);
    }
  };

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[hsl(var(--overlay)/0.6)] data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className={cn(
            "fixed left-1/2 top-[18vh] z-50 w-full max-w-xl -translate-x-1/2",
            "overflow-hidden rounded-surface border border-faint bg-elevated shadow-overlay",
            "data-[state=closed]:animate-out data-[state=open]:animate-in",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            "data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95",
          )}
        >
          <DialogPrimitive.Title className="sr-only">
            Search and go
          </DialogPrimitive.Title>

          <div className="flex items-center gap-3 border-b border-faint px-4">
            <Search className="size-4 shrink-0 text-muted" strokeWidth={1.75} />
            {/* eslint-disable-next-line jsx-a11y/no-autofocus -- a palette that
                opens without the caret in it is a palette you have to click. */}
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Search agents, workflows and screens"
              aria-label="Search agents, workflows and screens"
              className="h-12 min-w-0 flex-1 bg-transparent text-body text-foreground outline-none placeholder:text-muted"
            />
          </div>

          <ul className="max-h-80 overflow-y-auto p-2">
            {matches.length === 0 ? (
              <li className="px-3 py-6 text-center text-dense text-muted">
                Nothing matches “{query}”.
              </li>
            ) : (
              matches.map((entry, index) => {
                const Icon = entry.icon;
                const active = index === cursor;
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setCursor(index)}
                      onClick={() => go(entry)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-control px-3 py-2 text-left text-dense",
                        "transition-colors duration-fast ease-morph",
                        active
                          ? "bg-hover text-foreground"
                          : "text-secondary",
                      )}
                    >
                      <Icon
                        className="size-4 shrink-0 text-muted"
                        strokeWidth={1.75}
                      />
                      <span className="min-w-0 flex-1 truncate">
                        {entry.label}
                      </span>
                      {entry.hint === undefined ? null : (
                        <span className="shrink-0 font-mono text-label uppercase text-metadata">
                          {entry.hint}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
