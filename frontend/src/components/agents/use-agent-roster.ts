"use client";

import * as React from "react";

import type { AgentRead, RunRead } from "@/lib/api/types";

export type RosterFilter = "all" | "running" | "attention";

export const FILTERS: ReadonlyArray<{ id: RosterFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "running", label: "Running" },
  { id: "attention", label: "Needs attention" },
];

export function isBusy(run: RunRead | undefined): boolean {
  return (
    run !== undefined && (run.status === "running" || run.status === "pending")
  );
}

function matches(agent: AgentRead, q: string): boolean {
  if (q === "") return true;
  const hay =
    `${agent.name} ${agent.role} ${agent.tools.join(" ")}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((w) => hay.includes(w));
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * The roster's derived view of agents and their last day of runs: runs per
 * agent (newest first; the instrument reads runs[0] as the latest), what is
 * running or failing, the filter counts, and the filtered, ranked list.
 */
export function useAgentRoster({
  agentList,
  runs,
  filter,
  query,
}: {
  agentList: AgentRead[];
  runs: RunRead[] | undefined;
  filter: RosterFilter;
  query: string;
}) {
  const runsByAgent = React.useMemo(() => {
    const map = new Map<string, RunRead[]>();
    for (const r of runs ?? []) {
      const list = map.get(r.target_id) ?? [];
      list.push(r);
      map.set(r.target_id, list);
    }
    for (const list of map.values())
      list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return map;
  }, [runs]);

  const latestOf = React.useCallback(
    (id: string): RunRead | undefined => runsByAgent.get(id)?.[0],
    [runsByAgent],
  );

  const running = agentList.filter((a) => isBusy(latestOf(a.id)));
  const attention = agentList.filter(
    (a) => latestOf(a.id)?.status === "failed",
  );
  const counts: Record<RosterFilter, number> = {
    all: agentList.length,
    running: running.length,
    attention: attention.length,
  };

  const shown = agentList
    .filter((a) =>
      filter === "running"
        ? isBusy(latestOf(a.id))
        : filter === "attention"
          ? latestOf(a.id)?.status === "failed"
          : true,
    )
    .filter((a) => matches(a, query.trim()))
    .sort((a, b) => {
      const rank = (x: AgentRead): number => {
        const l = latestOf(x.id);
        return isBusy(l) ? 0 : l?.status === "failed" ? 1 : 2;
      };
      const d = rank(a) - rank(b);
      if (d !== 0) return d;
      const ta = latestOf(a.id)?.created_at ?? "";
      const tb = latestOf(b.id)?.created_at ?? "";
      if (ta !== tb) return tb.localeCompare(ta);
      return a.name.localeCompare(b.name);
    });

  return { runsByAgent, running, attention, counts, shown };
}

/** The headline's lede: what is configured and how the last day went. */
export function rosterLede({
  pending,
  error,
  total,
  running,
  attention,
  runsToday,
}: {
  pending: boolean;
  error: boolean;
  total: number;
  running: number;
  attention: number;
  runsToday: number;
}): string {
  if (pending) return "Loading your agents…";
  if (error) return "The list couldn’t be loaded.";
  if (total === 0)
    return "None yet. An agent is an AI model with a job, the tools it may use and, if you like, a memory.";
  return [
    plural(total, "agent", "agents"),
    running === 0 ? "none running" : `${running} running`,
    attention === 0
      ? null
      : `${attention} ${attention === 1 ? "needs" : "need"} attention`,
    `${plural(runsToday, "run", "runs")} in the last day`,
  ]
    .filter((s): s is string => s !== null)
    .join(" · ");
}
