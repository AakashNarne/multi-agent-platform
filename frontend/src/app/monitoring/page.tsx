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

import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useRunStats } from "@/lib/api/hooks";
import type { RunStats } from "@/lib/api/types";
import { cn } from "@/lib/utils";

const RANGES = [
  { label: "Last 6h", hours: 6, bucket: "hour" as const },
  { label: "Last 24h", hours: 24, bucket: "hour" as const },
  { label: "Last 7d", hours: 24 * 7, bucket: "day" as const },
  { label: "Last 30d", hours: 24 * 30, bucket: "day" as const },
];

export default function MonitoringPage(): React.ReactElement {
  const [rangeIdx, setRangeIdx] = React.useState(1);
  const range = RANGES[rangeIdx]!;
  const { data, isPending, isError, error } = useRunStats(range.hours, range.bucket);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted leading-relaxed max-w-2xl">
          Run health over time. Token spend, latency percentiles, and status
          breakdown. Refreshes every 30s.
        </p>
        <div className="flex">
          {RANGES.map((r, i) => (
            <button
              key={r.label}
              onClick={() => setRangeIdx(i)}
              className={cn(
                "px-3 py-1 border border-faint text-xs -ml-px transition-colors first:ml-0 first:rounded-l-md last:rounded-r-md",
                rangeIdx === i
                  ? "bg-accent text-accent-foreground"
                  : "text-muted hover:bg-hover hover:text-foreground",
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {isPending ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      ) : isError ? (
        <Card>
          <CardContent className="pt-6 text-sm text-destructive">
            Failed to load stats: {error.message}
          </CardContent>
        </Card>
      ) : (
        <>
          <KpiRow stats={data} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ChartCard title="Runs over time">
              <RunsOverTimeChart stats={data} />
            </ChartCard>
            <ChartCard title="Status breakdown">
              <StatusPie stats={data} />
            </ChartCard>
            <ChartCard title="Latency (ms)">
              <LatencyChart stats={data} />
            </ChartCard>
            <ChartCard title="Token spend">
              <TokensChart stats={data} />
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}

function ChartCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <Card>
      <div className="p-5">
        <CardTitle className="mb-4">{title}</CardTitle>
        <div className="h-56">{children}</div>
      </div>
    </Card>
  );
}

function KpiRow({ stats }: { stats: RunStats }): React.ReactElement {
  const successRate =
    stats.total_runs > 0
      ? Math.round((stats.status.completed / stats.total_runs) * 100)
      : 0;
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <Kpi label="Total runs" value={stats.total_runs.toLocaleString()} />
      <Kpi label="Success rate" value={`${successRate}%`} />
      <Kpi
        label="Tokens (in / out)"
        value={`${fmtNum(stats.tokens_in_total)} / ${fmtNum(stats.tokens_out_total)}`}
      />
      <Kpi label="p95 latency" value={fmtMs(stats.latency.p95_ms)} />
    </div>
  );
}

function Kpi({
  label,
  value,
}: {
  label: string;
  value: string;
}): React.ReactElement {
  return (
    <Card className="p-5">
      <CardTitle>{label}</CardTitle>
      <div className="text-2xl font-bold mt-2 font-mono truncate" title={value}>
        {value}
      </div>
    </Card>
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

function RunsOverTimeChart({ stats }: { stats: RunStats }): React.ReactElement {
  const data = makeChartData(stats);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="2 4" stroke="hsl(var(--border-default))" />
        <XAxis dataKey="bucketLabel" {...AXIS_STYLE} />
        <YAxis allowDecimals={false} {...AXIS_STYLE} />
        <Tooltip
          contentStyle={tooltipStyle()}
          labelStyle={{ color: "hsl(var(--text-muted))" }}
        />
        <Legend wrapperStyle={{ fontSize: 10 }} />
        <Bar dataKey="completed" stackId="s" fill="hsl(var(--accent))" name="completed" />
        <Bar dataKey="failed" stackId="s" fill="hsl(var(--status-destructive))" name="failed" />
        <Bar
          dataKey="running"
          stackId="s"
          fill="hsl(var(--text-muted))"
          name="running"
        />
        <Bar
          dataKey="pending"
          stackId="s"
          fill="hsl(var(--border-default))"
          name="pending"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

function StatusPie({ stats }: { stats: RunStats }): React.ReactElement {
  const entries: Array<{ name: string; value: number; color: string }> = [
    { name: "completed", value: stats.status.completed, color: "hsl(var(--accent))" },
    { name: "failed", value: stats.status.failed, color: "hsl(var(--status-destructive))" },
    { name: "running", value: stats.status.running, color: "hsl(var(--text-muted))" },
    { name: "pending", value: stats.status.pending, color: "hsl(var(--border-default))" },
    { name: "cancelled", value: stats.status.cancelled, color: "hsl(var(--text-muted))" },
  ].filter((e) => e.value > 0);

  if (entries.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-muted">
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
          data={entries}
          dataKey="value"
          nameKey="name"
          outerRadius={70}
          innerRadius={45}
          paddingAngle={2}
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
        <CartesianGrid strokeDasharray="2 4" stroke="hsl(var(--border-default))" />
        <XAxis dataKey="bucketLabel" {...AXIS_STYLE} />
        <YAxis allowDecimals={false} {...AXIS_STYLE} />
        <Tooltip
          contentStyle={tooltipStyle()}
          labelStyle={{ color: "hsl(var(--text-muted))" }}
          formatter={(value: number) => `${value}ms`}
        />
        <Legend wrapperStyle={{ fontSize: 10 }} />
        <Line
          type="monotone"
          dataKey="p50"
          stroke="hsl(var(--accent))"
          strokeWidth={1.5}
          dot={false}
        />
        <Line
          type="monotone"
          dataKey="p95"
          stroke="hsl(var(--status-destructive))"
          strokeWidth={1.5}
          dot={false}
        />
        <Line
          type="monotone"
          dataKey="max"
          stroke="hsl(var(--text-muted))"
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
        <CartesianGrid strokeDasharray="2 4" stroke="hsl(var(--border-default))" />
        <XAxis dataKey="bucketLabel" {...AXIS_STYLE} />
        <YAxis {...AXIS_STYLE} />
        <Tooltip
          contentStyle={tooltipStyle()}
          labelStyle={{ color: "hsl(var(--text-muted))" }}
          formatter={(value: number) => value.toLocaleString()}
        />
        <Legend wrapperStyle={{ fontSize: 10 }} />
        <Bar
          dataKey="tokensIn"
          stackId="t"
          fill="hsl(var(--text-muted))"
          name="tokens in"
        />
        <Bar
          dataKey="tokensOut"
          stackId="t"
          fill="hsl(var(--accent))"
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
    return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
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
