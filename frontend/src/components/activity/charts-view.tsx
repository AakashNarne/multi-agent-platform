"use client";

import * as React from "react";
import { Band, BandRow, RouteShell } from "@/components/panel/route";
import { Fold } from "@/components/panel/fold";




import { Segmented } from "@/components/panel/toolbar";
import { useRunStats } from "@/lib/api/hooks";
import type { RunStats } from "@/lib/api/types";

/**
 * The instrument wall.
 *
 * Four charts that were four cards in a 2x2 grid of rounded boxes, each with
 * its own padding, title and shadow. Here they share every edge: one hairline
 * grid and one gutter width.
 *
 * What changed in the band pass is the height model. The wall used to be
 * `grid-rows-[auto_minmax(0,1fr)]` inside a 100dvh shell, which meant four
 * charts were each squeezed to a quarter of whatever was left over — legible
 * at 1080p and unreadable on a laptop. Each chart now owns a definite height
 * and the page scrolls, so a chart is the size a chart should be and the
 * window size stops deciding whether the axis labels fit.
 */

const RANGES = [
  { label: "6h", hours: 6, bucket: "hour" as const },
  { label: "24h", hours: 24, bucket: "hour" as const },
  { label: "7d", hours: 24 * 7, bucket: "day" as const },
  { label: "30d", hours: 24 * 30, bucket: "day" as const },
];

export function ChartsView(): React.ReactElement {
  const [rangeIdx, setRangeIdx] = React.useState(1);
  const range = RANGES[rangeIdx] ?? RANGES[1]!;
  const { data, isPending, isError, error } = useRunStats(
    range.hours,
    range.bucket,
  );

  const meta = (
    <Segmented
      label="window"
      value={rangeIdx}
      onChange={setRangeIdx}
      options={RANGES.map((r, i) => ({ label: r.label, value: i }))}
    />
  );

  const buckets = data?.buckets ?? [];



  const successRate =
    data === undefined || data.total_runs === 0
      ? null
      : Math.round((data.status.completed / data.total_runs) * 100);

  /* A sentence about what this install has done, not the route's own name. */
  const headline =
    isError
      ? "Telemetry unavailable"
      : data === undefined
        ? "Reading the record"
        : data.total_runs === 0
          ? `Nothing ran in the last ${range.label}`
          : successRate !== null && successRate === 100
            ? `${data.total_runs} runs, all clean`
            : `${data.status.failed} of ${data.total_runs} runs failed`;

  const lede =
    isError
      ? "The backend did not answer. Everything on this page is derived from it — check that it is running."
      : data === undefined
        ? "Aggregating every run in the window: throughput, outcome mix, latency percentiles and token spend."
        : data.total_runs === 0
          ? "Nothing to aggregate in this window. Widen it to look further back, or run an agent and come back."
          : `${fmtNum(data.tokens_in_total + data.tokens_out_total)} tokens spent, p95 ${fmtMs(data.latency.p95_ms)}, across ${buckets.length} buckets of one ${data.bucket_size} each. The charts below break the same window down four ways.`;

  const header = (
    <Fold
      headline={headline}
      lede={lede}
      figures={
        data === undefined
          ? [
              { label: "runs", value: "—" },
              { label: "success", value: "—" },
              { label: "tokens", value: "—" },
              { label: "p95", value: "—" },
            ]
          : [
              {
                label: `runs · ${range.label}`,
                value: <span>{data.total_runs}</span>,
              },
              {
                label: "success",
                value: successRate === null ? "—" : `${successRate}%`,
              },
              {
                label: "tokens",
                value: fmtNum(data.tokens_in_total + data.tokens_out_total),
              },
              { label: "p95", value: fmtMs(data.latency.p95_ms) },
            ]
      }
      actions={meta}
    >
      {/* A GRID, not a dial. The window has a start and an end that are not
          the same instant — 6 hours, 30 days — so it does not close. */}
      
    </Fold>
  );

  if (isError) {
    return (
      <RouteShell>
        {header}
        <Band title="telemetry">
          <p>
            failed to load stats: {error.message}
          </p>
        </Band>
      </RouteShell>
    );
  }

  if (isPending) {
    return (
      <RouteShell>
        {header}
        <Band title="telemetry">
          <p>
            loading
          </p>
        </Band>
      </RouteShell>
    );
  }

  return (
    <RouteShell>
      {header}

      
      <Summary stats={data} />

      <BandRow>
        <Chart title="runs · by status">
          <RunsOverTimeChart stats={data} />
        </Chart>
        <Chart title="status mix">
          <StatusPie stats={data} />
        </Chart>
      </BandRow>
      <BandRow>
        <Chart title="latency · ms">
          <LatencyChart stats={data} />
        </Chart>
        <Chart title="token spend">
          <TokensChart stats={data} />
        </Chart>
      </BandRow>
      
    </RouteShell>
  );
}

function Chart({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.ReactElement {
  // Recharts owns its own series animation; nothing else animates here, so a
  // chart draws itself in and then holds.
  //
  // `ResponsiveContainer` measures its parent, so the parent must have a real
  // height rather than inheriting one from a stretched grid row. 18rem is the
  // smallest height at which the four-series legend and the y-axis ticks both
  // fit without collision.
  return (
    <Band title={title}>
      {children}
    </Band>
  );
}

/**
 * The three series behind the masthead's totals.
 *
 * The six-cell number grid that used to sit here is gone: every one of those
 * figures is now in the masthead or in the Instrument's readout column, and
 * printing them twice on one screen is how a dashboard starts reading as
 * padding. What is left is the part neither of those can do — the shape of
 * each series across the window, in one line apiece.
 */
function Summary({ stats }: { stats: RunStats }): React.ReactElement {
  const buckets = stats.buckets;

  return (
    <Band title="series" meta={`${buckets.length} buckets`}>
      <table>
        <thead>
          <tr>
            <th scope="col">series</th>
            <th scope="col">total</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">runs</th>
            <td>{stats.total_runs}</td>
          </tr>
          <tr>
            <th scope="row">p95</th>
            <td>{fmtMs(stats.latency.p95_ms)}</td>
          </tr>
          <tr>
            <th scope="row">tokens</th>
            <td>{fmtNum(stats.tokens_in_total + stats.tokens_out_total)}</td>
          </tr>
        </tbody>
      </table>
    </Band>
  );
}

interface ChartDatum {
  ts: string;
  bucketLabel: string;
  runs: number;
  completed: number;
  failed: number;
  running: number;
  pending: number;
  cancelled: number;
  p50: number;
  p95: number;
  max: number;
  tokensIn: number;
  tokensOut: number;
}

function makeChartData(stats: RunStats): ChartDatum[] {
  return stats.buckets.map((b) => ({
    ts: b.ts,
    bucketLabel: fmtBucketLabel(b.ts, stats.bucket_size),
    runs: b.runs,
    completed: b.status.completed,
    failed: b.status.failed,
    running: b.status.running,
    pending: b.status.pending,
    cancelled: b.status.cancelled,
    p50: b.latency.p50_ms,
    p95: b.latency.p95_ms,
    max: b.latency.max_ms,
    tokensIn: b.tokens_in,
    tokensOut: b.tokens_out,
  }));
}

/*
 * The four charts on this route were Recharts SVGs. The design reset removed
 * the charting layer, so each one is now the same data as a table — which is
 * what the chart was a picture of, and is readable with no stylesheet at all.
 */

function RunsOverTimeChart({ stats }: { stats: RunStats }): React.ReactElement {
  const data = makeChartData(stats);
  return (
    <table>
      <caption>Runs by status, per bucket</caption>
      <thead>
        <tr>
          <th scope="col">bucket</th>
          <th scope="col">completed</th>
          <th scope="col">failed</th>
          <th scope="col">running</th>
          <th scope="col">pending</th>
          <th scope="col">cancelled</th>
        </tr>
      </thead>
      <tbody>
        {data.map((d) => (
          <tr key={d.ts}>
            <th scope="row">{d.bucketLabel}</th>
            <td>{d.completed}</td>
            <td>{d.failed}</td>
            <td>{d.running}</td>
            <td>{d.pending}</td>
            <td>{d.cancelled}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function StatusPie({ stats }: { stats: RunStats }): React.ReactElement {
  const entries = [
    { name: "completed", value: stats.status.completed },
    { name: "failed", value: stats.status.failed },
    { name: "running", value: stats.status.running },
    { name: "pending", value: stats.status.pending },
    { name: "cancelled", value: stats.status.cancelled },
  ].filter((e) => e.value > 0);

  if (entries.length === 0) {
    return <div>no runs in this window</div>;
  }

  return (
    <table>
      <caption>Status mix</caption>
      <thead>
        <tr>
          <th scope="col">status</th>
          <th scope="col">runs</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((e) => (
          <tr key={e.name}>
            <th scope="row">{e.name}</th>
            <td>{e.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function LatencyChart({ stats }: { stats: RunStats }): React.ReactElement {
  const data = makeChartData(stats);
  return (
    <table>
      <caption>Latency percentiles, per bucket (ms)</caption>
      <thead>
        <tr>
          <th scope="col">bucket</th>
          <th scope="col">p50</th>
          <th scope="col">p95</th>
          <th scope="col">max</th>
        </tr>
      </thead>
      <tbody>
        {data.map((d) => (
          <tr key={d.ts}>
            <th scope="row">{d.bucketLabel}</th>
            <td>{d.p50}</td>
            <td>{d.p95}</td>
            <td>{d.max}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TokensChart({ stats }: { stats: RunStats }): React.ReactElement {
  const data = makeChartData(stats);
  return (
    <table>
      <caption>Token spend, per bucket</caption>
      <thead>
        <tr>
          <th scope="col">bucket</th>
          <th scope="col">tokens in</th>
          <th scope="col">tokens out</th>
        </tr>
      </thead>
      <tbody>
        {data.map((d) => (
          <tr key={d.ts}>
            <th scope="row">{d.bucketLabel}</th>
            <td>{d.tokensIn.toLocaleString()}</td>
            <td>{d.tokensOut.toLocaleString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function fmtBucketLabel(iso: string, bucket: "hour" | "day"): string {
  const d = new Date(iso);
  if (bucket === "hour") {
    return d.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function fmtNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toString();
}

function fmtMs(ms: number): string {
  if (ms === 0) return "n/a";
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(2)}s`;
  return `${(ms / 60_000).toFixed(2)}m`;
}
