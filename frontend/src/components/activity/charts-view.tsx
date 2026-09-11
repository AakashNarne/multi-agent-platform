"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";

import { Band, BandRow, RouteShell } from "@/components/panel/route";
import { Fold, fieldHue } from "@/components/panel/fold";
import { MarkField } from "@/components/panel/markfield";
import { Reveal } from "@/components/panel/reveal";
import { CountUp } from "@/components/panel/count-up";
import { Sparkline } from "@/components/panel/sparkline";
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

/** This route's identity hue (CLAUDE.md §route vocabulary). */
const HUE = 4;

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

  /* Bucket height against the busiest bucket in the window. An empty bucket
     keeps a one-mark base: "nothing ran then" is a real answer and must not
     look like missing data. */
  const throughput = React.useMemo(() => {
    const counts = buckets.map((b) => b.runs);
    const peak = Math.max(0, ...counts);
    if (peak === 0) return counts.map(() => 0.06);
    return counts.map((n) => (n === 0 ? 0.06 : n / peak));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  /* Failure hue only where failure was the MAJORITY of the bucket. Colouring
     every bucket that contains one failure makes a healthy install look like a
     red wall. */
  const badBuckets = React.useMemo(
    () => buckets.map((b) => b.runs > 0 && b.status.failed * 2 > b.runs),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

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
      hue={HUE}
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
                value: <CountUp value={data.total_runs} />,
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
      fit="cover"
      actions={meta}
    >
      {/* A GRID, not a dial. The window has a start and an end that are not
          the same instant — 6 hours, 30 days — so it does not close. */}
      <MarkField
        layout="grid"
        cols={Math.max(1, buckets.length)}
        magnitudes={throughput}
        alerts={badBuckets}
        hue={fieldHue(HUE)}
      />
    </Fold>
  );

  if (isError) {
    return (
      <RouteShell>
        {header}
        <Band title="telemetry">
          <p className="font-mono text-dense text-destructive">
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
          <p className="font-mono text-dense uppercase tracking-[0.08em] text-metadata">
            loading
          </p>
        </Band>
      </RouteShell>
    );
  }

  return (
    <RouteShell>
      {header}

      <Reveal>
      <Summary stats={data} />

      <BandRow cols="1-1">
        <Chart title="runs · by status">
          <RunsOverTimeChart stats={data} />
        </Chart>
        <Chart title="status mix">
          <StatusPie stats={data} />
        </Chart>
      </BandRow>
      <BandRow cols="1-1">
        <Chart title="latency · ms">
          <LatencyChart stats={data} />
        </Chart>
        <Chart title="token spend">
          <TokensChart stats={data} />
        </Chart>
      </BandRow>
      </Reveal>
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
    <Band title={title} flush bodyClassName="h-[18rem] p-3">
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
    <Band flush title="series" meta={`${buckets.length} buckets`}>
      <div className="grid grid-cols-1 gap-px bg-faint md:grid-cols-3">
        <Strip
          label="runs"
          values={buckets.map((b) => b.runs)}
          hint={`${stats.total_runs} total`}
        />
        <Strip
          label="p95"
          values={buckets.map((b) => b.latency.p95_ms)}
          hint={fmtMs(stats.latency.p95_ms)}
        />
        <Strip
          label="tokens"
          values={buckets.map((b) => b.tokens_in + b.tokens_out)}
          hint={fmtNum(stats.tokens_in_total + stats.tokens_out_total)}
        />
      </div>
    </Band>
  );
}

function Strip({
  label,
  values,
  hint,
}: {
  label: string;
  values: number[];
  hint: string;
}): React.ReactElement {
  return (
    <div className="flex min-w-0 items-center gap-3 bg-elevated px-3 py-3">
      <span className="w-12 shrink-0 font-mono text-label uppercase text-metadata">
        {label}
      </span>
      <div className="min-w-0 flex-1 text-accent-text">
        <Sparkline values={values} height={36} label={`${label} per bucket`} />
      </div>
      <span className="shrink-0 font-mono text-label tabular-nums text-metadata">
        {hint}
      </span>
    </div>
  );
}

const AXIS_STYLE = {
  stroke: "hsl(var(--text-muted))",
  fontSize: 10,
  tickLine: false,
};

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
 * Run-status series colours. Drawn from the categorical --chart-* ramp, never
 * from --accent or --status-*: "completed" used to be the brand accent and
 * "failed" the destructive red inside one stacked bar, which couples the chart
 * to two tokens that move for unrelated reasons. Declared once so the stacked
 * bar and the pie cannot disagree about what "running" looks like — they
 * previously both drew "running" and "cancelled" in --text-muted, two slices
 * in one colour.
 */
const STATUS_SERIES = {
  completed: "hsl(var(--chart-5))",
  failed: "hsl(var(--chart-4))",
  running: "hsl(var(--chart-1))",
  pending: "hsl(var(--chart-2))",
  cancelled: "hsl(var(--chart-3))",
} as const;

function RunsOverTimeChart({ stats }: { stats: RunStats }): React.ReactElement {
  const data = makeChartData(stats);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <CartesianGrid
          strokeDasharray="2 4"
          stroke="hsl(var(--border-default))"
        />
        <XAxis dataKey="bucketLabel" {...AXIS_STYLE} />
        <YAxis allowDecimals={false} {...AXIS_STYLE} />
        <Tooltip
          contentStyle={tooltipStyle()}
          labelStyle={{ color: "hsl(var(--text-muted))" }}
        />
        <Legend wrapperStyle={{ fontSize: 10 }} />
        <Bar
          isAnimationActive={false}
          dataKey="completed"
          stackId="s"
          fill={STATUS_SERIES.completed}
          name="completed"
        />
        <Bar
          isAnimationActive={false}
          dataKey="failed"
          stackId="s"
          fill={STATUS_SERIES.failed}
          name="failed"
        />
        <Bar
          isAnimationActive={false}
          dataKey="running"
          stackId="s"
          fill={STATUS_SERIES.running}
          name="running"
        />
        <Bar
          isAnimationActive={false}
          dataKey="pending"
          stackId="s"
          fill={STATUS_SERIES.pending}
          name="pending"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

function StatusPie({ stats }: { stats: RunStats }): React.ReactElement {
  const entries: Array<{ name: string; value: number; color: string }> = [
    {
      name: "completed",
      value: stats.status.completed,
      color: STATUS_SERIES.completed,
    },
    { name: "failed", value: stats.status.failed, color: STATUS_SERIES.failed },
    {
      name: "running",
      value: stats.status.running,
      color: STATUS_SERIES.running,
    },
    {
      name: "pending",
      value: stats.status.pending,
      color: STATUS_SERIES.pending,
    },
    {
      name: "cancelled",
      value: stats.status.cancelled,
      color: STATUS_SERIES.cancelled,
    },
  ].filter((e) => e.value > 0);

  if (entries.length === 0) {
    return (
      <div className="grid h-full place-items-center font-mono text-dense uppercase tracking-[0.08em] text-metadata">
        no runs in this window
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Tooltip
          contentStyle={tooltipStyle()}
          labelStyle={{ color: "hsl(var(--text-muted))" }}
        />
        <Legend wrapperStyle={{ fontSize: 10 }} />
        <Pie
          isAnimationActive={false}
          data={entries}
          dataKey="value"
          nameKey="name"
          outerRadius={70}
          innerRadius={45}
          // Gaps separate slices, so a lone slice gets none: with one status
          // in the window the padding is a notch cut out of an otherwise
          // complete ring for no reason.
          paddingAngle={entries.length > 1 ? 2 : 0}
        >
          {entries.map((e) => (
            <Cell key={e.name} fill={e.color} stroke="hsl(var(--bg-wash))" />
          ))}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}

function LatencyChart({ stats }: { stats: RunStats }): React.ReactElement {
  const data = makeChartData(stats);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data}>
        <CartesianGrid
          strokeDasharray="2 4"
          stroke="hsl(var(--border-default))"
        />
        <XAxis dataKey="bucketLabel" {...AXIS_STYLE} />
        <YAxis allowDecimals={false} {...AXIS_STYLE} />
        <Tooltip
          contentStyle={tooltipStyle()}
          labelStyle={{ color: "hsl(var(--text-muted))" }}
          formatter={(value: number) => `${value}ms`}
        />
        <Legend wrapperStyle={{ fontSize: 10 }} />
        <Line
          isAnimationActive={false}
          type="monotone"
          dataKey="p50"
          stroke="hsl(var(--chart-1))"
          strokeWidth={1.5}
          dot={false}
        />
        <Line
          isAnimationActive={false}
          type="monotone"
          dataKey="p95"
          stroke="hsl(var(--chart-2))"
          strokeWidth={1.5}
          dot={false}
        />
        <Line
          isAnimationActive={false}
          type="monotone"
          dataKey="max"
          stroke="hsl(var(--chart-3))"
          strokeWidth={1}
          strokeDasharray="3 3"
          dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function TokensChart({ stats }: { stats: RunStats }): React.ReactElement {
  const data = makeChartData(stats);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <CartesianGrid
          strokeDasharray="2 4"
          stroke="hsl(var(--border-default))"
        />
        <XAxis dataKey="bucketLabel" {...AXIS_STYLE} />
        <YAxis {...AXIS_STYLE} />
        <Tooltip
          contentStyle={tooltipStyle()}
          labelStyle={{ color: "hsl(var(--text-muted))" }}
          formatter={(value: number) => value.toLocaleString()}
        />
        <Legend wrapperStyle={{ fontSize: 10 }} />
        <Bar
          isAnimationActive={false}
          dataKey="tokensIn"
          stackId="t"
          fill="hsl(var(--chart-1))"
          name="tokens in"
        />
        <Bar
          isAnimationActive={false}
          dataKey="tokensOut"
          stackId="t"
          fill="hsl(var(--chart-2))"
          name="tokens out"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

function tooltipStyle(): React.CSSProperties {
  return {
    background: "hsl(var(--bg-wash))",
    border: "1px solid hsl(var(--border-default))",
    fontSize: 11,
    color: "hsl(var(--text-primary))",
  };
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
