"use client";

import * as React from "react";
import Link from "next/link";

import {
  AgentInstrument,
  AgentInstrumentGrid,
} from "@/components/instrument/agent-instrument";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AgentRead, RunRead } from "@/lib/api/types";

import styles from "./agents.module.css";
import { FILTERS, isBusy, type RosterFilter } from "./use-agent-roster";

/** The filter tabs and the search field above the roster. */
export function RosterToolbar({
  filter,
  onFilterChange,
  counts,
  query,
  onQueryChange,
  searchRef,
}: {
  filter: RosterFilter;
  onFilterChange: (filter: RosterFilter) => void;
  counts: Record<RosterFilter, number>;
  query: string;
  onQueryChange: (query: string) => void;
  searchRef: React.RefObject<HTMLInputElement | null>;
}): React.ReactElement {
  const onTabKey = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const i = FILTERS.findIndex((f) => f.id === filter);
    const nextIndex =
      (i + (e.key === "ArrowRight" ? 1 : FILTERS.length - 1)) % FILTERS.length;
    const next = FILTERS[nextIndex];
    if (next === undefined) return;
    onFilterChange(next.id);
    e.currentTarget
      .querySelector<HTMLButtonElement>(`[data-filter="${next.id}"]`)
      ?.focus();
  };

  return (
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
            onClick={() => onFilterChange(f.id)}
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
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search agents"
          className={styles.searchInput}
        />
        <kbd className={styles.searchKey} aria-hidden="true">
          /
        </kbd>
      </label>
    </div>
  );
}

/** A plain notice in the roster's place: title, body, actions. */
function RosterNotice({
  title,
  body,
  actions,
  alert = false,
}: {
  title: string;
  body: React.ReactNode;
  actions: React.ReactNode;
  alert?: boolean;
}): React.ReactElement {
  return (
    <div className={styles.notice} role={alert ? "alert" : undefined}>
      <p className={styles.noticeTitle}>{title}</p>
      <p className={styles.noticeBody}>{body}</p>
      <div className={styles.noticeActions}>{actions}</div>
    </div>
  );
}

/** The roster itself, or whichever notice stands in for it. */
export function RosterBody({
  pending,
  error,
  onRetry,
  total,
  shown,
  runsByAgent,
  now,
  filter,
  query,
  onNewAgent,
  onShowAll,
  onRun,
  onEdit,
}: {
  pending: boolean;
  error: Error | null;
  onRetry: () => void;
  total: number;
  shown: AgentRead[];
  runsByAgent: ReadonlyMap<string, RunRead[]>;
  now: React.ComponentProps<typeof AgentInstrument>["now"];
  filter: RosterFilter;
  query: string;
  onNewAgent: () => void;
  onShowAll: () => void;
  onRun: (agent: AgentRead) => void;
  onEdit: (agent: AgentRead) => void;
}): React.ReactElement {
  if (pending) return <RosterSkeleton />;
  if (error !== null) {
    return (
      <RosterNotice
        alert
        title="Your agents couldn’t be loaded."
        body={
          <>
            The local engine said: <code>{error.message}</code>.
            Check that the backend is running; this page also retries on
            its own.
          </>
        }
        actions={
          <Button size="sm" onClick={onRetry}>
            Try again
          </Button>
        }
      />
    );
  }
  if (total === 0) {
    return (
      <RosterNotice
        title="No agents yet."
        body="Describe what you want in a sentence and the assistant drafts one for you, or install a ready-made agent from the library."
        actions={
          <>
            <Button size="sm" variant="default" onClick={onNewAgent}>
              New agent
            </Button>
            <Button size="sm" asChild>
              <Link href="/library">Browse the library</Link>
            </Button>
          </>
        }
      />
    );
  }
  if (shown.length === 0) {
    const q = query.trim();
    return (
      <RosterNotice
        title={
          q !== ""
            ? `No agents match “${q}”.`
            : filter === "running"
              ? "Nothing is running right now."
              : "Nothing needs your attention."
        }
        body={
          q !== ""
            ? "Search looks at names, roles and tools."
            : filter === "running"
              ? "Agents show up here the moment a run starts."
              : "Agents whose last run failed show up here."
        }
        actions={
          <Button size="sm" onClick={onShowAll}>
            Show all agents
          </Button>
        }
      />
    );
  }
  return (
    <AgentInstrumentGrid>
      {shown.map((a) => {
        const list = runsByAgent.get(a.id) ?? [];
        const href = `/agents?agent=${a.id}`;
        return (
          <AgentInstrument
            key={a.id}
            agent={a}
            runs={list}
            now={now}
            href={href}
            actions={
              <AgentActions
                agent={a}
                latest={list[0]}
                href={href}
                onRun={onRun}
                onEdit={onEdit}
              />
            }
          />
        );
      })}
    </AgentInstrumentGrid>
  );
}

/** What an instrument offers, by the state of its latest run. */
function AgentActions({
  agent,
  latest,
  href,
  onRun,
  onEdit,
}: {
  agent: AgentRead;
  latest: RunRead | undefined;
  href: string;
  onRun: (agent: AgentRead) => void;
  onEdit: (agent: AgentRead) => void;
}): React.ReactElement {
  if (latest !== undefined && isBusy(latest)) {
    return (
      <>
        <Button size="sm" variant="default" asChild>
          <Link href={`/runs?run=${latest.id}`}>Open run</Link>
        </Button>
        <Button size="sm" asChild>
          <Link href={href}>Details</Link>
        </Button>
      </>
    );
  }
  if (latest?.status === "failed") {
    return (
      <>
        <Button size="sm" variant="destructive" onClick={() => onRun(agent)}>
          Run again
        </Button>
        <Button size="sm" asChild>
          <Link href={href}>Open</Link>
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onEdit(agent)}>
          Edit
        </Button>
      </>
    );
  }
  return (
    <>
      <Button size="sm" variant="default" asChild>
        <Link href={href}>Open</Link>
      </Button>
      <Button size="sm" onClick={() => onRun(agent)}>
        Run now
      </Button>
      <Button size="sm" variant="ghost" onClick={() => onEdit(agent)}>
        Edit
      </Button>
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
