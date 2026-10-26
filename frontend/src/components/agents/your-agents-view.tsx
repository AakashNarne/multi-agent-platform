"use client";

/**
 * /agents: every configured agent as an instrument (its day on a dial, its
 * facts beside it), filterable by what needs you. `?agent=<id>` swaps the
 * roster for that agent's machine view; `?new=1` opens the create flow, which
 * is where the top bar's New agent button lands.
 */

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Fold, FoldAction } from "@/components/panel/fold";
import { RouteShell } from "@/components/panel/route";
import { useNow } from "@/components/instrument/use-now";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CreateAgentDialog,
  DeleteAgentDialog,
  EditAgentDialog,
} from "@/components/agents/agent-dialogs";
import { AgentDetail } from "@/components/agents/agent-detail";
import { RosterBody, RosterToolbar } from "@/components/agents/agent-roster";
import { BackLink } from "@/components/agents/back-link";
import {
  RunConsole,
  type ConsoleSubject,
} from "@/components/agents/run-console";
import {
  FILTERS,
  rosterLede,
  useAgentRoster,
  type RosterFilter,
} from "@/components/agents/use-agent-roster";
import { useAgents, useRuns,
  useRunsByAgent } from "@/lib/api/hooks";
import type { AgentRead } from "@/lib/api/types";

import styles from "./agents.module.css";

/** "/" focuses search, as the key hint in the field promises. */
function useSlashToSearch(
  enabled: boolean,
  searchRef: React.RefObject<HTMLInputElement | null>,
): void {
  React.useEffect(() => {
    if (!enabled) return;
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
  }, [enabled, searchRef]);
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
  const [filter, setFilter] = React.useState<RosterFilter>("all");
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
  const roster = useAgentRoster({
    agentList,
    runs: runs.data,
    filter,
    query,
  });

  useSlashToSearch(agentParam === null, searchRef);

  const runAgent = (a: AgentRead): void =>
    setSubject({ kind: "agent", agent: a });

  const selected =
    agentParam === null
      ? null
      : (agentList.find((a) => a.id === agentParam) ?? null);

  // The roster only loads the last day; the detail view needs the agent's own recent history.
  const selectedRuns = useRunsByAgent(selected?.id ?? null, 50);
  const listError = agents.isError ? agents.error : null;
  const retry = (): void => void agents.refetch();

  let body: React.ReactNode;
  if (agentParam === null) {
    body = (
      <RouteShell>
        <Fold
          headline="Your agents"
          lede={rosterLede({
            pending: agents.isPending,
            error: agents.isError,
            total: agentList.length,
            running: roster.running.length,
            attention: roster.attention.length,
            runsToday: (runs.data ?? []).length,
          })}
          actions={
            <FoldAction onClick={() => setParam("new", "1")}>
              New agent
            </FoldAction>
          }
        />

        <div className={styles.listArea}>
          <RosterToolbar
            filter={filter}
            onFilterChange={setFilter}
            counts={roster.counts}
            query={query}
            onQueryChange={setQuery}
            searchRef={searchRef}
          />

          <div
            id="agent-roster"
            role="tabpanel"
            aria-label={FILTERS.find((f) => f.id === filter)?.label}
          >
            <RosterBody
              pending={agents.isPending}
              error={listError}
              onRetry={retry}
              total={agentList.length}
              shown={roster.shown}
              runsByAgent={roster.runsByAgent}
              now={now}
              filter={filter}
              query={query}
              onNewAgent={() => setParam("new", "1")}
              onShowAll={() => {
                setQuery("");
                setFilter("all");
              }}
              onRun={runAgent}
              onEdit={setEditing}
            />
          </div>
        </div>
      </RouteShell>
    );
  } else if (selected !== null) {
    body = (
      <AgentDetail
        agent={selected}
        runs={selectedRuns.data ?? roster.runsByAgent.get(selected.id) ?? []}
        now={now}
        onRun={runAgent}
        onEdit={setEditing}
        onDelete={setDeleting}
      />
    );
  } else {
    body = agents.isPending ? (
      <DetailSkeleton />
    ) : (
      <AgentMissing error={listError} onRetry={retry} />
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

/** `?agent=<id>` names an agent that isn't in the list (or the list failed). */
function AgentMissing({
  error,
  onRetry,
}: {
  error: Error | null;
  onRetry: () => void;
}): React.ReactElement {
  return (
    <RouteShell>
      <BackLink />
      <Fold
        headline={
          error !== null
            ? "This agent couldn’t be loaded"
            : "That agent isn’t here any more"
        }
        lede={
          error !== null
            ? `The local engine said: ${error.message}. Check that the backend is running, then try again.`
            : "It may have been deleted, or the link came from another computer. Pick one from your list instead."
        }
        actions={
          error !== null ? (
            <FoldAction onClick={onRetry}>Try again</FoldAction>
          ) : undefined
        }
      />
    </RouteShell>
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
