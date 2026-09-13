"use client";

import * as React from "react";


import { Band, BandRow, RouteShell } from "@/components/panel/route";
import { Fold } from "@/components/panel/fold";



import { Pane } from "@/components/panel/pane";
import { DataTable, type Column } from "@/components/panel/data-table";

import { Meter } from "@/components/panel/meter";

import { Segmented, ToolButton } from "@/components/panel/toolbar";
import { RunDetail } from "@/components/runs/run-detail";
import {
  duration,
  relativeTime,
  runStatus,
} from "@/components/runs/run-status";
import { useRuns } from "@/lib/api/hooks";
import type { RunRead } from "@/lib/api/types";


/**
 * Runs: the window's shape at the top, the whole history on the left, one
 * run's detail on the right.
 *
 * The list and detail stay side by side — reading a run and scanning the list
 * are things an operator does together, and a modal over the table made every
 * comparison cost two clicks. What changed in the redesign is that the pair is
 * no longer stretched to the viewport. The table scrolls inside a bounded
 * band, the detail matches its height, and the histogram that used to be a
 * 20px strip above the table is now the route's centerpiece, at a size where
 * the shape of the day is actually readable.
 */

const TYPE_OPTIONS = ["any", "agent", "workflow"] as const;
const STATUS_OPTIONS = [
  "any",
  "pending",
  "running",
  "completed",
  "failed",
  "cancelled",
] as const;
const RANGE_OPTIONS = [
  { label: "1h", value: 1 },
  { label: "6h", value: 6 },
  { label: "24h", value: 24 },
  { label: "7d", value: 24 * 7 },
] as const;

type TypeFilter = (typeof TYPE_OPTIONS)[number];
type StatusFilter = (typeof STATUS_OPTIONS)[number];

/**
 * Runs per bucket over the loaded window, for the strip above the table. The
 * bucket count is fixed rather than derived from the range so the strip's
 * resolution does not change under the operator when they switch ranges.
 */
function histogram(runs: readonly RunRead[], hours: number): number[] {
  const buckets = 32;
  const out = new Array<number>(buckets).fill(0);
  const now = Date.now();
  const span = hours * 3600 * 1000;
  for (const r of runs) {
    const age = now - new Date(r.created_at).getTime();
    if (age < 0 || age > span) continue;
    const i = Math.min(
      buckets - 1,
      Math.floor(((span - age) / span) * buckets),
    );
    out[i] = (out[i] ?? 0) + 1;
  }
  return out;
}

export function RunsView(): React.ReactElement {
  const [type, setType] = React.useState<TypeFilter>("any");
  const [status, setStatus] = React.useState<StatusFilter>("any");
  const [hours, setHours] = React.useState<number>(24);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const runs = useRuns({
    type: type === "any" ? undefined : type,
    status: status === "any" ? undefined : status,
    hours,
    limit: 100,
  });

  // Memoised because it feeds animated props: a fresh array identity on every
  // render would retarget the mark field on every render rather than when the
  // window's contents change.
  const rows = React.useMemo(() => runs.data ?? [], [runs.data]);
  // Falls back to the newest run rather than to an empty pane. Arriving on
  // this page always has an obvious subject — the thing that just ran — and
  // an unselected right pane was 700px of "select a run" for no reason.
  const selected =
    rows.find((r) => r.id === selectedId) ?? rows[0] ?? null;

  const columns: ReadonlyArray<Column<RunRead>> = [
    {
      key: "status",
      header: "",
      width: "20px",
      render: (r) => <span>{runStatus(r.status)}</span>,
    },
    {
      key: "id",
      header: "run",
      width: "80px",
      numeric: true,
      render: (r) => <span>{r.id.slice(0, 8)}</span>,
    },
    {
      key: "type",
      header: "type",
      width: "72px",
      render: (r) => <span>{r.type}</span>,
    },
    {
      key: "state",
      header: "state",
      width: "80px",
      render: (r) => (
        <span
        >
          {r.status}
        </span>
      ),
    },
    {
      key: "trigger",
      header: "trigger",
      width: "76px",
      render: (r) => <span>{r.trigger_type}</span>,
    },
    {
      key: "age",
      header: "age",
      width: "56px",
      align: "right",
      numeric: true,
      render: (r) => (
        <span>{relativeTime(r.created_at)}</span>
      ),
    },
    {
      key: "dur",
      header: "dur",
      width: "72px",
      align: "right",
      numeric: true,
      render: (r) => (
        <span>
          {duration(r.started_at, r.completed_at)}
        </span>
      ),
    },
  ];

  const hist = React.useMemo(() => histogram(rows, hours), [rows, hours]);
  const failed = rows.filter((r) => r.status === "failed").length;
  const live = rows.filter(
    (r) => r.status === "running" || r.status === "pending",
  ).length;

  const list = (
    <Pane
      title="runs"
      meta={
        <>
          <Segmented
            label="type"
            value={type}
            onChange={setType}
            options={TYPE_OPTIONS.map((v) => ({ label: v, value: v }))}
          />
          <Segmented
            label="state"
            value={status}
            onChange={setStatus}
            options={STATUS_OPTIONS.map((v) => ({
              label: v === "any" ? "any" : v.slice(0, 4),
              value: v,
            }))}
          />
          <Segmented
            label="range"
            value={hours}
            onChange={setHours}
            options={RANGE_OPTIONS.map((o) => ({
              label: o.label,
              value: o.value,
            }))}
          />
          <ToolButton
            onClick={() => void runs.refetch()}
            aria-label="Refresh runs"
          >
            
          </ToolButton>
        </>
      }
    >
        {runs.isError ? (
          <p>
            failed to load runs: {runs.error.message}
          </p>
        ) : (
          <DataTable
            label="Runs"
            columns={columns}
            rows={rows}
            rowKey={(r) => r.id}
            selectedKey={selectedId}
            onSelect={(r) => setSelectedId(r.id)}
            empty={runs.isPending ? "loading" : "no runs in window"}
          />
        )}
    </Pane>
  );

  const windowLabel =
    RANGE_OPTIONS.find((o) => o.value === hours)?.label ?? `${hours}h`;

  /* A sentence about what this install has been doing, not the route's name. */
  const headline =
    rows.length === 0
      ? `Nothing ran in the last ${windowLabel}`
      : live > 0
        ? `${live} ${live === 1 ? "run is" : "runs are"} in flight`
        : failed === 0
          ? `${rows.length} ${rows.length === 1 ? "run" : "runs"}, all clean`
          : `${failed} of ${rows.length} runs failed`;

  const lede =
    rows.length === 0
      ? "Runs appear here the moment they start, whether you started them or a schedule did. Widen the window to look further back."
      : `Busiest stretch ran ${Math.max(0, ...hist)} in one bucket. The list below is capped at the newest 100; the window and the filters above it decide what is counted.`;

  return (
    <RouteShell>
      <Fold
        headline={headline}
        lede={lede}
        figures={[
          { label: `runs · ${windowLabel}`, value: <span>{rows.length}</span> },
          { label: "in flight", value: <span>{live}</span> },
          { label: "failed", value: <span>{failed}</span> },
          {
            label: "failure rate",
            value:
              rows.length === 0
                ? "—"
                : `${Math.round((failed / rows.length) * 100)}%`,
          },
        ]}
      >
        {/* A GRID, not a dial. The window has a start and an end that are not
            the same instant — 6 hours, 7 days — so it does not close, and
            wrapping it would put a seam where the data has none. */}
        
      </Fold>

      
      {/*
        `items-stretch` on the row is what keeps these two level: the table is
        bounded by its own scroller, and the detail pane's `h-full` then
        resolves against the taller of the pair rather than against the
        viewport. Neither can end halfway down the other.
      */}
      {/*
        The one band on this route with a definite height. A run detail can be
        thousands of pixels of transcript and a run list can be four rows, so
        letting either size the row produces a void beside the other. Fixing
        the row and letting both panes scroll inside it is what keeps the pair
        full at any data volume — and it is bounded rather than viewport-sized,
        so the page still scrolls past it.
      */}
      <BandRow>
        {/*
          The left column is two stacked bands, not one stretched one. A run
          list is short on a quiet install, and a single band forced to match
          the detail pane's height would be exactly the void this redesign is
          about — so the leftover column height goes to a real breakdown of the
          same window instead of to nothing.
        */}
        <div>
          <Band
          >
            {list}
          </Band>
          <Band
            title="window breakdown"
            meta={`${rows.length} runs`}
          >
            <div>
              <div>
                <p>
                  by state
                </p>
                {mix(rows, (r) => r.status).map(([k, n, max]) => (
                  <Meter key={k} label={k} value={n} max={max} />
                ))}
              </div>
              <div>
                <p>
                  by trigger
                </p>
                {mix(rows, (r) => r.trigger_type).map(([k, n, max]) => (
                  <Meter key={k} label={k} value={n} max={max} />
                ))}
              </div>
            </div>
            
          </Band>
        </div>
        <Band
        >
          <RunDetail run={selected} />
        </Band>
      </BandRow>
      
    </RouteShell>
  );
}

/**
 * Counts by an arbitrary key, biggest first, each row carrying the maximum so
 * a `Meter` can size its bar without the caller computing it twice.
 */
function mix(
  runs: readonly RunRead[],
  by: (r: RunRead) => string,
): Array<[string, number, number]> {
  const counts = new Map<string, number>();
  for (const r of runs) {
    const k = by(r);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const max = sorted[0]?.[1] ?? 1;
  return sorted.map(([k, n]) => [k, n, max]);
}
