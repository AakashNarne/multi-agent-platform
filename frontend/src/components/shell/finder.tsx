"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { animate } from "animejs";
import { CornerDownLeft } from "lucide-react";

import { DESTINATIONS, type Destination } from "@/lib/nav/destinations";
import { useAgents, useWorkflows, useTools, useRuns } from "@/lib/api/hooks";
import { springTier } from "@/lib/motion/springs";
import { motionIsOff } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { cn } from "@/lib/utils";

/**
 * One finder for the whole app. ⌘K, or the button at the top of the sidebar.
 *
 * WHY IT SEARCHES DATA AND NOT JUST SCREENS. A palette that only offers
 * navigation answers "where is the agents page", which the sidebar already
 * answers. The question people actually have is "where is the thing called
 * X" — an agent they named, a workflow, a tool they half-remember, a run that
 * failed this morning. So the index is destinations PLUS live records, and a
 * record navigates to the screen that shows it.
 *
 * Matching is deliberately forgiving: a destination carries `keywords`, so
 * "cron" finds Schedules and "prompt" finds Agents even though neither word is
 * in the label. Someone searching for what they want to do should not have to
 * guess the name we gave the screen.
 */

type ResultKind = "screen" | "agent" | "workflow" | "tool" | "run";

interface Result {
  id: string;
  kind: ResultKind;
  title: string;
  detail: string;
  href: string;
  /** Lowercase haystack. */
  match: string;
}

const KIND_LABEL: Record<ResultKind, string> = {
  screen: "screen",
  agent: "agent",
  workflow: "workflow",
  tool: "tool",
  run: "run",
};

function screenResult(d: Destination): Result {
  return {
    id: `screen:${d.id}`,
    kind: "screen",
    title: d.label,
    detail: d.blurb,
    href: d.href,
    match: [d.label, d.blurb, ...d.keywords].join(" ").toLowerCase(),
  };
}

/** Ranked: exact prefix beats word-start beats substring. Ties keep index order. */
function rank(result: Result, query: string): number {
  const i = result.match.indexOf(query);
  if (i < 0) return -1;
  if (result.title.toLowerCase().startsWith(query)) return 0;
  if (i === 0 || result.match[i - 1] === " ") return 1;
  return 2;
}

/**
 * The panel only mounts while open, which is what keeps its four queries off
 * every other screen in the app. Doing this with an `enabled` flag instead
 * would mean the hooks still run, and the run query in particular had to be
 * handed a `limit` — a disabled-but-present query with `limit: 0` is a 422 from
 * the backend, which is exactly the bug this shape avoids.
 */
export function Finder({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): React.ReactElement | null {
  if (!open) return null;
  return <FinderPanel onClose={onClose} />;
}

function FinderPanel({ onClose }: { onClose: () => void }): React.ReactElement {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [cursor, setCursor] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const agents = useAgents();
  const workflows = useWorkflows();
  const tools = useTools();
  const runs = useRuns({ limit: 40 });

  const index = React.useMemo<Result[]>(() => {
    const out: Result[] = DESTINATIONS.map(screenResult);
    for (const a of agents.data ?? []) {
      out.push({
        id: `agent:${a.id}`,
        kind: "agent",
        title: a.name,
        detail: a.role,
        href: `/agents?agent=${a.id}`,
        match: `${a.name} ${a.role}`.toLowerCase(),
      });
    }
    for (const w of workflows.data ?? []) {
      out.push({
        id: `workflow:${w.id}`,
        kind: "workflow",
        title: w.name,
        detail: w.description ?? "Workflow",
        href: `/workflows/${w.id}`,
        match: `${w.name} ${w.description ?? ""}`.toLowerCase(),
      });
    }
    for (const t of tools.data ?? []) {
      out.push({
        id: `tool:${t.name}`,
        kind: "tool",
        title: t.name,
        detail: t.description,
        href: `/tools?tool=${encodeURIComponent(t.name)}`,
        match: `${t.name} ${t.description}`.toLowerCase(),
      });
    }
    for (const r of runs.data ?? []) {
      out.push({
        id: `run:${r.id}`,
        kind: "run",
        title: r.id.slice(0, 8),
        detail: `${r.status} · ${r.type}`,
        href: `/runs?run=${r.id}`,
        match: `${r.id} ${r.status} ${r.type}`.toLowerCase(),
      });
    }
    return out;
  }, [agents.data, workflows.data, tools.data, runs.data]);

  const results = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    // Empty query shows the screens, so the panel is a map of the app rather
    // than a blank box that gives nothing until you already know what to type.
    if (q === "") return index.filter((r) => r.kind === "screen");
    return index
      .map((r) => ({ r, score: rank(r, q) }))
      .filter((x) => x.score >= 0)
      .sort((a, b) => a.score - b.score)
      .slice(0, 12)
      .map((x) => x.r);
  }, [index, query]);

  React.useEffect(() => {
    setCursor(0);
  }, [query]);

  React.useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const go = React.useCallback(
    (result: Result | undefined) => {
      if (result === undefined) return;
      router.push(result.href);
      onClose();
    },
    [router, onClose],
  );

  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (event.key === "Escape") {
      onClose();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((c) => Math.min(results.length - 1, c + 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setCursor((c) => Math.max(0, c - 1));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      go(results[cursor]);
    }
  };

  // Spring open. One of the six signature moments, and the reason it is a
  // spring rather than a tier: the panel is being released into place, so a
  // little overshoot reads as a physical object arriving.
  const { ref } = useAnimeScope<HTMLDivElement>((self) => {
    if (motionIsOff()) return;
    const panel = self.root?.querySelector("[data-finder-panel]");
    if (panel == null) return;
    animate(panel, { opacity: [0, 1], scale: [0.97, 1], y: [-6, 0], ...springTier("snap") });
  }, []);

  return (
    <div
      ref={ref}
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Find anything"
    >
      <button
        type="button"
        aria-label="Close finder"
        onClick={onClose}
        className="absolute inset-0 bg-canvas/70 backdrop-blur-[2px]"
      />
      <div
        data-finder-panel
        className="relative w-[min(38rem,calc(100vw-2rem))] overflow-hidden rounded-surface border border-border-strong bg-elevated shadow-overlay"
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search screens, agents, workflows, tools, runs…"
          aria-label="Search"
          className="w-full border-b border-faint bg-transparent px-4 py-3 text-body text-foreground outline-none placeholder:text-metadata"
        />
        <ul className="max-h-[50vh] overflow-y-auto py-1">
          {results.length === 0 ? (
            <li className="px-4 py-6 text-center text-dense text-metadata">
              Nothing matches “{query}”.
            </li>
          ) : (
            results.map((result, i) => (
              <li key={result.id}>
                <button
                  type="button"
                  onMouseEnter={() => setCursor(i)}
                  onClick={() => go(result)}
                  className={cn(
                    "flex w-full items-center gap-3 px-4 py-2 text-left",
                    i === cursor ? "bg-hover" : "",
                  )}
                >
                  <span className="w-16 shrink-0 font-mono text-label uppercase text-metadata">
                    {KIND_LABEL[result.kind]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-dense text-foreground">
                      {result.title}
                    </span>
                    <span className="block truncate text-label text-metadata">
                      {result.detail}
                    </span>
                  </span>
                  {i === cursor ? (
                    <CornerDownLeft
                      className="size-3.5 shrink-0 text-metadata"
                      strokeWidth={1.75}
                      aria-hidden
                    />
                  ) : null}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
