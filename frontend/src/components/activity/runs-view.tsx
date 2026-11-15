"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { animate, stagger } from "animejs";

import { Band, RouteShell } from "@/components/panel/route";
import { Fold } from "@/components/panel/fold";
import { DataTable, type Column } from "@/components/panel/data-table";
import { Segmented } from "@/components/panel/toolbar";
import { DayTimeline } from "@/components/instrument/day-timeline";
import { todaysMarks } from "@/components/instrument/run-marks";
import { StatusChip } from "@/components/instrument/status-chip";
import { useNow } from "@/components/instrument/use-now";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RunDetail } from "@/components/runs/run-detail";
import { plainError } from "@/components/runs/event-format";
import { duration, runStatus } from "@/components/runs/run-status";
import { EASE, useAnimeScope } from "@/lib/motion";
import { useAgents, useRun, useRuns, useWorkflows } from "@/lib/api/hooks";
import type { RunRead } from "@/lib/api/types";

import styles from "./runs-view.module.css";

/**
 * Runs: today's shape on a tick scale at the top, the history on the left,
 * one run's whole story on the right. The selected run lives in `?run=` so a
 * failure can be linked to from anywhere (Overview's "Open run" does).
 */

const STATE_OPTIONS = [
  { label: "All", value: "all" },
  { label: "Failed", value: "failed" },
  { label: "Running", value: "running" },
  { label: "Done", value: "completed" },
  { label: "Queued", value: "pending" },
  { label: "Stopped", value: "cancelled" },
] as const;
const TYPE_OPTIONS = [
  { label: "All", value: "all" },
  { label: "Agents", value: "agent" },
  { label: "Workflows", value: "workflow" },
] as const;
const WINDOW_OPTIONS = [
  { label: "24 hours", value: 24 },
  { label: "7 days", value: 24 * 7 },
] as const;

type StateFilter = (typeof STATE_OPTIONS)[number]["value"];
type TypeFilter = (typeof TYPE_OPTIONS)[number]["value"];

const TRIGGER_WORDS: Record<RunRead["trigger_type"], string> = {
  manual: "You",
  cron: "Schedule",
  webhook: "Webhook",
};

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function startedLabel(iso: string): string {
  const d = new Date(iso);
  if (d.toDateString() === new Date().toDateString()) return clock(iso);
  return `${d.toLocaleDateString([], { month: "short", day: "numeric" })} ${d
    .toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })}`;
}

export function RunsView(): React.ReactElement {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const selectedId = params.get("run");

  const [state, setState] = React.useState<StateFilter>("all");
  const [type, setType] = React.useState<TypeFilter>("all");
  const [hours, setHours] = React.useState<number>(24);

  const now = useNow();
  const agents = useAgents();
  const workflows = useWorkflows();
  const runs = useRuns({
    type: type === "all" ? undefined : type,
    status: state === "all" ? undefined : state,
    hours,
    limit: 100,
  });
  // The day strip and the headline always describe the whole day, whatever
  // the table is filtered to. Same query key as Overview, so it is shared.
  const day = useRuns({ hours: 24, limit: 200 });

  const rows = React.useMemo(() => runs.data ?? [], [runs.data]);
  const dayRuns = React.useMemo(() => day.data ?? [], [day.data]);

  // A linked run may be older than the window or filtered out of the table;
  // fetch it on its own so the detail pane still has its subject.
  const inList = selectedId === null ? undefined : rows.find((r) => r.id === selectedId);
  const linked = useRun(selectedId !== null && inList === undefined ? selectedId : null);
  const selected: RunRead | null =
    selectedId === null ? (rows[0] ?? null) : (inList ?? linked.data ?? null);

  const select = React.useCallback(
    (id: string): void => {
      const next = new URLSearchParams(params.toString());
      next.set("run", id);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  const nameOf = React.useCallback(
    (r: RunRead): string =>
      r.type === "agent"
        ? (agents.data?.find((a) => a.id === r.target_id)?.name ??
          (agents.isPending ? "Agent" : "Deleted agent"))
        : (workflows.data?.find((w) => w.id === r.target_id)?.name ??
          (workflows.isPending ? "Workflow" : "Deleted workflow")),
    [agents.data, agents.isPending, workflows.data, workflows.isPending],
  );

  const ready = runs.data !== undefined;
  const tableRef = useAnimeScope<HTMLDivElement>(
    ({ reduced }) => {
      if (reduced || !ready) return;
      animate("tbody tr", {
        opacity: [0, 1],
        x: [-6, 0],
        duration: 420,
        delay: stagger(22, { start: 120 }),
        ease: EASE.out,
      });
    },
    [ready],
  );

  const columns: ReadonlyArray<Column<RunRead>> = [
    {
      key: "status",
      header: "Status",
      width: "104px",
      render: (r) => <StatusChip status={runStatus(r.status)} />,
    },
    {
      key: "name",
      header: "Agent or workflow",
      render: (r) => (
        <span className={styles.nameCell}>
          <span className={styles.name} title={nameOf(r)}>
            {nameOf(r)}
          </span>
          <span className={styles.sub}>
            {r.type === "agent" ? "Agent" : "Workflow"}
            {r.error !== null ? ` · ${plainError(r.error).summary}` : ""}
          </span>
        </span>
      ),
    },
    {
      key: "id",
      header: "Run",
      width: "92px",
      render: (r) => <span className={styles.mono}>{r.id.slice(0, 8)}</span>,
    },
    {
      key: "trigger",
      header: "Started by",
      width: "96px",
      render: (r) => <span className={styles.muted}>{TRIGGER_WORDS[r.trigger_type]}</span>,
    },
    {
      key: "started",
      header: "Started",
      width: "120px",
      align: "right",
      numeric: true,
      render: (r) => <span>{startedLabel(r.started_at ?? r.created_at)}</span>,
    },
    {
      key: "took",
      header: "Took",
      width: "84px",
      align: "right",
      numeric: true,
      render: (r) => <span>{duration(r.started_at, r.completed_at)}</span>,
    },
  ];

  /* Headline and figures describe today, not the filtered table. */
  const failedToday = dayRuns.filter((r) => r.status === "failed");
  const liveToday = dayRuns.filter((r) => r.status === "running" || r.status === "pending");
  const settled = dayRuns.filter(
    (r) => r.status === "completed" || r.status === "failed" || r.status === "cancelled",
  ).length;
  const okRate =
    settled === 0
      ? null
      : Math.round((dayRuns.filter((r) => r.status === "completed").length / settled) * 100);

  const headline = day.isError
    ? "Run history isn’t loading"
    : day.isPending
      ? "Reading today’s runs"
      : liveToday.length > 0
        ? `${liveToday.length} ${liveToday.length === 1 ? "run is" : "runs are"} working now`
        : dayRuns.length === 0
          ? "Nothing has run today"
          : failedToday.length === 0
            ? `${dayRuns.length} ${dayRuns.length === 1 ? "run" : "runs"} today, all finished`
            : `${failedToday.length} of ${dayRuns.length} runs failed today`;

  const lede = day.isError
    ? "The local engine didn’t answer. Check that it’s running; this page reconnects on its own."
    : dayRuns.length === 0
      ? "Runs appear here the moment they start, whether you started them or a schedule did."
      : "Every run in the last day, newest first. Pick one to read what it did, step by step.";

  const dayMarks = now === null ? [] : todaysMarks(dayRuns, now);
  const filtered = state !== "all" || type !== "all";
  const windowWord = hours === 24 ? "the last 24 hours" : "the last 7 days";

  let table: React.ReactNode;
  if (runs.isError) {
    table = (
      <div className={styles.state} role="alert">
        <p>
          Couldn’t load runs: {runs.error.message}. Check that the local engine is running, then try
          again.
        </p>
        <Button size="sm" onClick={() => void runs.refetch()}>
          Try again
        </Button>
      </div>
    );
  } else if (runs.isPending) {
    table = (
      <div className={styles.skeletons} aria-label="Loading runs">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className={styles.skeletonRow} />
        ))}
      </div>
    );
  } else {
    table = (
      <div className={styles.tableWrap} ref={tableRef}>
        <DataTable
          label="Runs"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
          selectedKey={selected?.id ?? null}
          onSelect={(r) => select(r.id)}
          empty={
            filtered ? (
              <span className={styles.emptyLine}>
                No {state === "all" ? "" : `${state} `}
                {type === "all" ? "runs" : `${type} runs`} in {windowWord}.{" "}
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => {
                    setState("all");
                    setType("all");
                  }}
                >
                  Show all runs
                </button>
              </span>
            ) : (
              <span className={styles.emptyLine}>
                No runs in {windowWord}. <Link href="/agents">Run an agent</Link> and it shows up
                here straight away.
              </span>
            )
          }
        />
      </div>
    );
  }

  return (
    <RouteShell>
      <Fold
        headline={headline}
        lede={lede}
        figures={[
          { label: "Runs today", value: day.isPending ? "—" : dayRuns.length },
          { label: "Finished cleanly", value: okRate === null ? "—" : `${okRate}%` },
          { label: "Working now", value: liveToday.length },
          { label: "Failed today", value: failedToday.length },
        ]}
        actions={
          <Button onClick={() => void Promise.all([runs.refetch(), day.refetch(), linked.refetch()])}>
            Refresh
          </Button>
        }
      />

      <DayTimeline
        marks={dayMarks}
        now={now}
        from={0}
        to={24}
        label="Today’s runs on a 24-hour scale"
        end={
          <span>
            {dayMarks.length} {dayMarks.length === 1 ? "run" : "runs"} today
          </span>
        }
      />

      <div className={styles.split}>
        <Band
          title="History"
          meta={
            runs.data === undefined ? undefined : (
              <span className={styles.mono}>
                {rows.length}
                {rows.length === 100 ? "+" : ""} shown
              </span>
            )
          }
        >
          <div className={styles.filters}>
            <Segmented label="State" value={state} onChange={setState} options={STATE_OPTIONS} />
            <Segmented label="Type" value={type} onChange={setType} options={TYPE_OPTIONS} />
            <Segmented label="Window" value={hours} onChange={setHours} options={WINDOW_OPTIONS} />
          </div>
          {table}
        </Band>

        <aside className={styles.detail} aria-label="Selected run">
          {selectedId !== null && selected === null ? (
            linked.isPending ? (
              <div className={styles.skeletons}>
                <Skeleton style={{ width: "30%" }} />
                <Skeleton style={{ width: "70%", minHeight: 28 }} />
                <Skeleton style={{ width: "90%" }} />
              </div>
            ) : (
              <div className={styles.state}>
                <p>
                  That run couldn’t be found. It may have been deleted, or the link is from another
                  computer.
                </p>
                <Button
                  size="sm"
                  onClick={() => router.replace(pathname, { scroll: false })}
                >
                  Show the newest run
                </Button>
              </div>
            )
          ) : (
            <RunDetail run={selected} />
          )}
        </aside>
      </div>
    </RouteShell>
  );
}
