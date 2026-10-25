"use client";

/**
 * /agents: every configured agent as an instrument (its day on a dial, its
 * facts beside it), filterable by what needs you. `?agent=<id>` swaps the
 * roster for that agent's machine view; `?new=1` opens the create flow, which
 * is where the top bar's New agent button lands.
 */

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Fold, FoldAction } from "@/components/panel/fold";
import { RouteShell } from "@/components/panel/route";
import {
  AgentInstrument,
  AgentInstrumentGrid,
} from "@/components/instrument/agent-instrument";
import { useNow } from "@/components/instrument/use-now";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CreateAgentDialog,
  DeleteAgentDialog,
  EditAgentDialog,
} from "@/components/agents/agent-dialogs";
import { AgentDetail } from "@/components/agents/agent-detail";
import { BackLink } from "@/components/agents/back-link";
import {
  RunConsole,
  type ConsoleSubject,
} from "@/components/agents/run-console";
import { useAgents, useRuns,
  useRunsByAgent } from "@/lib/api/hooks";
import type { AgentRead, RunRead } from "@/lib/api/types";

import styles from "./agents.module.css";

type Filter = "all" | "running" | "attention";

const FILTERS: ReadonlyArray<{ id: Filter; label: string }> = [
  { id: "all", label: "All" },
  { id: "running", label: "Running" },
  { id: "attention", label: "Needs attention" },
];

function isBusy(run: RunRead | undefined): boolean {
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

export function YourAgentsView(): React.ReactElement {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const agentParam = params.get("agent");
  const createOpen = params.get("new") === "1";

  const agents = useAgents();
  const runs = useRuns({ type: "agent", hours: 24, limit: 200 });
  const now = useNow();

  const [editing, setEditing] = React.useState<AgentRead | null>(null);
  const [deleting, setDeleting] = React.useState<AgentRead | null>(null);
  const [subject, setSubject] = React.useState<ConsoleSubject | null>(null);
  const [filter, setFilter] = React.useState<Filter>("all");
  const [query, setQuery] = React.useState("");
  const searchRef = React.useRef<HTMLInputElement>(null);

  const setParam = React.useCallback(
    (key: string, value: string | null): void => {
      const next = new URLSearchParams(params.toString());
      if (value === null) next.delete(key);
      else next.set(key, value);
      const qs = next.toString();
      router.replace(qs === "" ? pathname : `${pathname}?${qs}`, {
        scroll: false,
      });
    },
    [params, pathname, router],
  );

  const agentList = React.useMemo(() => agents.data ?? [], [agents.data]);

  // Newest first per agent; the instrument reads runs[0] as the latest.
  const runsByAgent = React.useMemo(() => {
    const map = new Map<string, RunRead[]>();
    for (const r of runs.data ?? []) {
      const list = map.get(r.target_id) ?? [];
      list.push(r);
      map.set(r.target_id, list);
    }
    for (const list of map.values())
      list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return map;
  }, [runs.data]);

  const latestOf = React.useCallback(
    (id: string): RunRead | undefined => runsByAgent.get(id)?.[0],
    [runsByAgent],
  );

  const running = agentList.filter((a) => isBusy(latestOf(a.id)));
  const attention = agentList.filter(
    (a) => latestOf(a.id)?.status === "failed",
  );
  const counts: Record<Filter, number> = {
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

  // "/" focuses search, as the key hint in the field promises.
  React.useEffect(() => {
    if (agentParam !== null) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      // Never steal focus out of an open dialog or sheet.
      if (document.querySelector('[role="dialog"][data-state="open"], [aria-modal="true"]')) return;
      const t = e.target as HTMLElement | null;
      if (
        t !== null &&
        (t.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))
      )
        return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [agentParam]);

  const onTabKey = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const i = FILTERS.findIndex((f) => f.id === filter);
    const nextIndex =
      (i + (e.key === "ArrowRight" ? 1 : FILTERS.length - 1)) % FILTERS.length;
    const next = FILTERS[nextIndex];
    if (next === undefined) return;
    setFilter(next.id);
    e.currentTarget
      .querySelector<HTMLButtonElement>(`[data-filter="${next.id}"]`)
      ?.focus();
  };

  const runAgent = (a: AgentRead): void =>
    setSubject({ kind: "agent", agent: a });
  const today = (runs.data ?? []).length;

  const lede = agents.isPending
    ? "Loading your agents…"
    : agents.isError
      ? "The list couldn’t be loaded."
      : agentList.length === 0
        ? "None yet. An agent is an AI model with a job, the tools it may use and, if you like, a memory."
        : [
            plural(agentList.length, "agent", "agents"),
            running.length === 0 ? "none running" : `${running.length} running`,
            attention.length === 0
              ? null
              : `${attention.length} ${attention.length === 1 ? "needs" : "need"} attention`,
            `${plural(today, "run", "runs")} in the last day`,
          ]
            .filter((s): s is string => s !== null)
            .join(" · ");

  const selected =
    agentParam === null
      ? null
      : (agentList.find((a) => a.id === agentParam) ?? null);

  // The roster only loads the last day; the detail view needs the agent's own recent history.
  const selectedRuns = useRunsByAgent(selected?.id ?? null, 50);

  let body: React.ReactNode;
  if (agentParam !== null) {
    body =
      selected !== null ? (
        <AgentDetail
          agent={selected}
          runs={selectedRuns.data ?? runsByAgent.get(selected.id) ?? []}
          now={now}
          onRun={runAgent}
          onEdit={setEditing}
          onDelete={setDeleting}
        />
      ) : agents.isPending ? (
        <DetailSkeleton />
      ) : (
        <RouteShell>
          <BackLink />
          <Fold
            headline={
              agents.isError
                ? "This agent couldn’t be loaded"
                : "That agent isn’t here any more"
            }
            lede={
              agents.isError
                ? `The local engine said: ${agents.error.message}. Check that the backend is running, then try again.`
                : "It may have been deleted, or the link came from another computer. Pick one from your list instead."
            }
            actions={
              agents.isError ? (
                <FoldAction onClick={() => void agents.refetch()}>
                  Try again
                </FoldAction>
              ) : undefined
            }
          />
        </RouteShell>
      );
  } else {
    body = (
      <RouteShell>
        <Fold
          headline="Your agents"
          lede={lede}
          actions={
            <FoldAction onClick={() => setParam("new", "1")}>
              New agent
            </FoldAction>
          }
        />

        <div className={styles.listArea}>
          <div className={styles.toolbar}>
            <div
              role="tablist"
              aria-label="Filter agents"
              className={styles.filters}
              onKeyDown={onTabKey}
            >
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  data-filter={f.id}
                  aria-selected={filter === f.id}
                  aria-controls="agent-roster"
                  tabIndex={filter === f.id ? 0 : -1}
                  className={styles.filter}
                  data-tone={
                    f.id === "attention" && counts.attention > 0
                      ? "failed"
                      : undefined
                  }
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                  <span className={styles.filterCount}>{counts[f.id]}</span>
                </button>
              ))}
            </div>
            <label className={styles.search}>
              <svg
                className={styles.searchIcon}
                width="14"
                height="14"
                viewBox="0 0 14 14"
                aria-hidden="true"
              >
                <circle
                  cx="6"
                  cy="6"
                  r="4.4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.3"
                />
                <path
                  d="M9.3 9.3 12.6 12.6"
                  stroke="currentColor"
                  strokeWidth="1.3"
                />
              </svg>
              <span className="sr-only">Search agents</span>
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search agents"
                className={styles.searchInput}
              />
              <kbd className={styles.searchKey} aria-hidden="true">
                /
              </kbd>
            </label>
          </div>

          <div
            id="agent-roster"
            role="tabpanel"
            aria-label={FILTERS.find((f) => f.id === filter)?.label}
          >
            {agents.isPending ? (
              <RosterSkeleton />
            ) : agents.isError ? (
              <div className={styles.notice} role="alert">
                <p className={styles.noticeTitle}>
                  Your agents couldn’t be loaded.
                </p>
                <p className={styles.noticeBody}>
                  The local engine said: <code>{agents.error.message}</code>.
                  Check that the backend is running; this page also retries on
                  its own.
                </p>
                <div className={styles.noticeActions}>
                  <Button size="sm" onClick={() => void agents.refetch()}>
                    Try again
                  </Button>
                </div>
              </div>
            ) : agentList.length === 0 ? (
              <div className={styles.notice}>
                <p className={styles.noticeTitle}>No agents yet.</p>
                <p className={styles.noticeBody}>
                  Describe what you want in a sentence and the assistant drafts
                  one for you, or install a ready-made agent from the library.
                </p>
                <div className={styles.noticeActions}>
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => setParam("new", "1")}
                  >
                    New agent
                  </Button>
                  <Button size="sm" asChild>
                    <Link href="/library">Browse the library</Link>
                  </Button>
                </div>
              </div>
            ) : shown.length === 0 ? (
              <div className={styles.notice}>
                <p className={styles.noticeTitle}>
                  {query.trim() !== ""
                    ? `No agents match “${query.trim()}”.`
                    : filter === "running"
                      ? "Nothing is running right now."
                      : "Nothing needs your attention."}
                </p>
                <p className={styles.noticeBody}>
                  {query.trim() !== ""
                    ? "Search looks at names, roles and tools."
                    : filter === "running"
                      ? "Agents show up here the moment a run starts."
                      : "Agents whose last run failed show up here."}
                </p>
                <div className={styles.noticeActions}>
                  <Button
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      setFilter("all");
                    }}
                  >
                    Show all agents
                  </Button>
                </div>
              </div>
            ) : (
              <AgentInstrumentGrid>
                {shown.map((a) => {
                  const list = runsByAgent.get(a.id) ?? [];
                  const latest = list[0];
                  const href = `/agents?agent=${a.id}`;
                  return (
                    <AgentInstrument
                      key={a.id}
                      agent={a}
                      runs={list}
                      now={now}
                      href={href}
                      actions={
                        latest !== undefined && isBusy(latest) ? (
                          <>
                            <Button size="sm" variant="default" asChild>
                              <Link href={`/runs?run=${latest.id}`}>
                                Open run
                              </Link>
                            </Button>
                            <Button size="sm" asChild>
                              <Link href={href}>Details</Link>
                            </Button>
                          </>
                        ) : latest?.status === "failed" ? (
                          <>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => runAgent(a)}
                            >
                              Run again
                            </Button>
                            <Button size="sm" asChild>
                              <Link href={href}>Open</Link>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditing(a)}
                            >
                              Edit
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button size="sm" variant="default" asChild>
                              <Link href={href}>Open</Link>
                            </Button>
                            <Button size="sm" onClick={() => runAgent(a)}>
                              Run now
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditing(a)}
                            >
                              Edit
                            </Button>
                          </>
                        )
                      }
                    />
                  );
                })}
              </AgentInstrumentGrid>
            )}
          </div>
        </div>
      </RouteShell>
    );
  }

  return (
    <>
      {body}
      <CreateAgentDialog
        open={createOpen}
        onOpenChange={(open) => setParam("new", open ? "1" : null)}
        onCreated={(a) => {
          const next = new URLSearchParams(params.toString());
          next.delete("new");
          next.set("agent", a.id);
          router.replace(`${pathname}?${next.toString()}`, { scroll: false });
        }}
      />
      <EditAgentDialog agent={editing} onClose={() => setEditing(null)} />
      <DeleteAgentDialog
        agent={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={(id) => {
          if (agentParam === id) setParam("agent", null);
        }}
      />
      <RunConsole subject={subject} onClose={() => setSubject(null)} />
    </>
  );
}

function RosterSkeleton(): React.ReactElement {
  return (
    <div
      className={styles.skelGrid}
      aria-busy="true"
      aria-label="Loading agents"
    >
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={styles.skelCell}>
          <Skeleton className={styles.skelDial} />
          <div className={styles.skelLines}>
            <Skeleton className={styles.skelShort} />
            <Skeleton className={styles.skelTitle} />
            <Skeleton />
            <Skeleton className={styles.skelShort} />
            <Skeleton />
          </div>
        </div>
      ))}
    </div>
  );
}

function DetailSkeleton(): React.ReactElement {
  return (
    <RouteShell>
      <div
        className={styles.skelDetail}
        aria-busy="true"
        aria-label="Loading agent"
      >
        <Skeleton className={styles.skelShort} />
        <Skeleton className={styles.skelHeadline} />
        <Skeleton className={styles.skelLede} />
        <Skeleton className={styles.skelMachine} />
      </div>
    </RouteShell>
  );
}
