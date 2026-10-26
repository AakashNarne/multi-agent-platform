"use client";

import * as React from "react";
import Link from "next/link";
import { animate, stagger, svg } from "animejs";

import { Band, BandRow, RouteShell } from "@/components/panel/route";
import { Fold } from "@/components/panel/fold";
import { Readout } from "@/components/panel/readout";
import { Segmented } from "@/components/panel/toolbar";
import { dayFraction, useNow } from "@/components/instrument/use-now";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EASE, useAnimeScope } from "@/lib/motion";
import { useRunStats } from "@/lib/api/hooks";
import type { RunStats } from "@/lib/api/types";

import {
  BarChart,
  HourDial,
  LineChart,
  MixScale,
  type HourSlot,
  type MixPart,
} from "./instrument-charts";
import styles from "./charts-view.module.css";

/**
 * Insights: how this install has been doing. The lead is the last day as a
 * 24-hour dial (the day closes on itself, so a dial is the honest shape);
 * below it, the chosen window as ruled charts. Each chart keeps its numbers
 * in a table behind a disclosure for screen readers and for copying.
 */

/** Bands in a row hold their content at the top rather than spreading it over the taller sibling's height. */
const TOP: React.CSSProperties = { alignContent: "start" };

const RANGES = [
  { label: "6 hours", short: "6h", hours: 6, bucket: "hour" as const },
  { label: "24 hours", short: "24h", hours: 24, bucket: "hour" as const },
  { label: "7 days", short: "7d", hours: 24 * 7, bucket: "day" as const },
  { label: "30 days", short: "30d", hours: 24 * 30, bucket: "day" as const },
];

export function ChartsView(): React.ReactElement {
  const [rangeIdx, setRangeIdx] = React.useState(1);
  const range = RANGES[rangeIdx] ?? RANGES[1]!;
  const stats = useRunStats(range.hours, range.bucket);
  const day = useRunStats(24, "hour");
  const now = useNow();

  const data = stats.data;
  const ready = data !== undefined && day.data !== undefined;

  const root: React.RefObject<HTMLDivElement | null> = useAnimeScope<HTMLDivElement>(
    ({ reduced }) => {
      const el = root.current;
      if (reduced || !ready || el === null) return;
      const marks = el.querySelectorAll<SVGGeometryElement>("[data-draw]");
      if (marks.length === 0) return;
      animate(svg.createDrawable(Array.from(marks)), {
        draw: ["0 0", "0 1"],
        duration: 900,
        delay: stagger(10, { start: 80 }),
        ease: EASE.out,
      });
    },
    [ready],
  );

  const settled =
    data === undefined ? 0 : data.status.completed + data.status.failed + data.status.cancelled;
  const okRate =
    data === undefined || settled === 0 ? null : Math.round((data.status.completed / settled) * 100);

  const headline = stats.isError
    ? "Insights aren’t loading"
    : data === undefined
      ? "Reading the record"
      : data.total_runs === 0
        ? `Nothing ran in the last ${range.label}`
        : data.status.failed === 0
          ? `${data.total_runs} ${data.total_runs === 1 ? "run" : "runs"}, none failed`
          : `${data.status.failed} of ${data.total_runs} runs failed`;

  const lede = stats.isError
    ? "The local engine didn’t answer. Check that it’s running, then try again."
    : data === undefined
      ? "Adding up every run in the window."
      : data.total_runs === 0
        ? "Pick a longer window to look further back, or run an agent and come back."
        : `In the last ${range.label}. A typical run took ${fmtMs(data.latency.p50_ms)}; the slowest one in twenty took ${fmtMs(data.latency.p95_ms)} or longer.`;

  return (
    <RouteShell>
      <Fold
        headline={headline}
        lede={lede}
        figures={[
          { label: `Runs, ${range.short}`, value: data?.total_runs ?? "—" },
          { label: "Finished cleanly", value: okRate === null ? "—" : `${okRate}%` },
          { label: "Typical run", value: data === undefined ? "—" : fmtMs(data.latency.p50_ms) },
          {
            label: "Tokens",
            value: data === undefined ? "—" : fmtNum(data.tokens_in_total + data.tokens_out_total),
          },
        ]}
        actions={
          <Segmented
            label="Window"
            value={rangeIdx}
            onChange={setRangeIdx}
            options={RANGES.map((r, i) => ({ label: r.short, value: i }))}
          />
        }
      />

      <div ref={root} className={styles.body}>
        {stats.isError ? (
          <div className={styles.state} role="alert">
            <p>
              Couldn’t load the numbers: {stats.error.message}. Check that the local engine is
              running, then try again.
            </p>
            <Button size="sm" onClick={() => void stats.refetch()}>
              Try again
            </Button>
          </div>
        ) : !ready ? (
          <Loading />
        ) : (
          <>
            <DayLead stats={day.data} now={now} />
            <WindowCharts stats={data} rangeLabel={range.label} />
          </>
        )}
      </div>
    </RouteShell>
  );
}

function Loading(): React.ReactElement {
  return (
    <div className={styles.loading} aria-label="Loading insights">
      <Skeleton className={styles.loadingDial} />
      <div className={styles.loadingLines}>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} />
        ))}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- lead --- */

function hourSlots(stats: RunStats): HourSlot[] {
  const slots: HourSlot[] = Array.from({ length: 24 }, (_, hour) => ({ hour, ok: 0, failed: 0, other: 0 }));
  for (const b of stats.buckets) {
    const s = slots[new Date(b.ts).getHours()];
    if (s === undefined) continue;
    s.ok += b.status.completed;
    s.failed += b.status.failed;
    s.other += b.status.running + b.status.pending + b.status.cancelled;
  }
  return slots;
}

function DayLead({ stats, now }: { stats: RunStats; now: Date | null }): React.ReactElement {
  const slots = hourSlots(stats);
  const sum = (s: HourSlot): number => s.ok + s.failed + s.other;
  const busiest = [...slots].sort((a, b) => sum(b) - sum(a))[0];
  const activeHours = slots.filter((s) => sum(s) > 0).length;
  const failedHours = slots.filter((s) => s.failed > 0).map((s) => s.hour);
  const hh = (h: number): string => `${String(h).padStart(2, "0")}:00`;

  const caption = `Runs per hour over the last 24 hours: ${stats.total_runs} in total${
    busiest !== undefined && sum(busiest) > 0 ? `, busiest at ${hh(busiest.hour)} with ${sum(busiest)}` : ""
  }${stats.status.failed > 0 ? `, ${stats.status.failed} failed` : ""}.`;

  return (
    <section className={styles.lead} aria-labelledby="day-lead">
      <div className={styles.dialWrap}>
        <HourDial
          slots={slots}
          nowFraction={now === null ? null : dayFraction(now)}
          total={stats.total_runs}
          caption={caption}
        />
      </div>
      <div className={styles.leadText}>
        <h2 id="day-lead">The last 24 hours, hour by hour</h2>
        <p className={styles.leadLede}>
          {stats.total_runs === 0
            ? "Nothing ran in the last day. Each run will land on the dial at the hour it started."
            : `Each stroke is an hour; its length is how many runs started then. Failures stack on the outside in rust. Midnight is at the top.`}
        </p>
        <div className={styles.readouts}>
          <Readout label="Busiest hour" mono>
            {busiest === undefined || sum(busiest) === 0 ? "—" : `${hh(busiest.hour)} · ${sum(busiest)} runs`}
          </Readout>
          <Readout label="Hours with activity" mono>
            {activeHours} of 24
          </Readout>
          <Readout label="Failed" mono>
            {stats.status.failed === 0 ? "none" : `${stats.status.failed} · at ${failedHours.map(hh).join(", ")}`}
          </Readout>
          <Readout label="Typical run" mono>
            {fmtMs(stats.latency.p50_ms)}
          </Readout>
          <Readout label="Slowest run" mono>
            {fmtMs(stats.latency.max_ms)}
          </Readout>
          <Readout label="Tokens in / out" mono>
            {`${fmtNum(stats.tokens_in_total)} / ${fmtNum(stats.tokens_out_total)}`}
          </Readout>
        </div>
        <details className={styles.numbers}>
          <summary>Show runs per hour as a table</summary>
          <table>
            <caption className="sr-only">Runs per hour, last 24 hours</caption>
            <thead>
              <tr>
                <th scope="col">Hour</th>
                <th scope="col">Done</th>
                <th scope="col">Failed</th>
                <th scope="col">Other</th>
              </tr>
            </thead>
            <tbody>
              {slots
                .filter((s) => sum(s) > 0)
                .map((s) => (
                  <tr key={s.hour}>
                    <th scope="row">{hh(s.hour)}</th>
                    <td>{s.ok}</td>
                    <td>{s.failed}</td>
                    <td>{s.other}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          {activeHours === 0 ? <p className={styles.quiet}>No runs to list.</p> : null}
        </details>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- window --- */

function WindowCharts({ stats, rangeLabel }: { stats: RunStats; rangeLabel: string }): React.ReactElement {
  const b = stats.buckets;
  const labels = b.map((x) => fmtBucketLabel(x.ts, stats.bucket_size));
  const anyLatency = b.some((x) => x.latency.samples > 0);
  const anyTokens = stats.tokens_in_total + stats.tokens_out_total > 0;

  const parts: MixPart[] = [
    { key: "completed", label: "Done", value: stats.status.completed, tone: "ink" },
    { key: "failed", label: "Failed", value: stats.status.failed, tone: "failed" },
    { key: "cancelled", label: "Stopped", value: stats.status.cancelled, tone: "faint" },
    {
      key: "live",
      label: "Running or queued",
      value: stats.status.running + stats.status.pending,
      tone: "ink2",
    },
  ];

  if (stats.total_runs === 0) {
    return (
      <Band title={`Over the last ${rangeLabel}`}>
        <div className={styles.state}>
          <p>
            Nothing ran in this window, so there’s nothing to chart yet. Try a longer window above,
            or <Link href="/agents">run an agent</Link>.
          </p>
        </div>
      </Band>
    );
  }

  return (
    <>
      <Band title="Runs over time" meta={`${b.length} ${stats.bucket_size === "hour" ? "hours" : "days"}`}>
        <BarChart
          caption={`Runs per ${stats.bucket_size} by outcome over the last ${rangeLabel}`}
          labels={labels}
          series={[
            { key: "ok", label: "Done", tone: "ink", values: b.map((x) => x.status.completed) },
            {
              key: "other",
              label: "Stopped, running or queued",
              tone: "faint",
              values: b.map((x) => x.status.cancelled + x.status.running + x.status.pending),
            },
            { key: "failed", label: "Failed", tone: "failed", values: b.map((x) => x.status.failed) },
          ]}
        />
        <Numbers
          summary="Show runs over time as a table"
          head={["Done", "Failed", "Stopped", "Running", "Queued"]}
          rows={b.map((x, i) => ({
            key: x.ts,
            cells: [
              labels[i] ?? "",
              x.status.completed,
              x.status.failed,
              x.status.cancelled,
              x.status.running,
              x.status.pending,
            ],
          }))}
        />
      </Band>

      <BandRow>
        <Band title="How long runs take" meta="per bucket" style={TOP}>
          {anyLatency ? (
            <LineChart
              caption={`Typical and slow run times per ${stats.bucket_size}`}
              labels={labels}
              format={fmtMsShort}
              series={[
                { key: "p50", label: "Typical (median)", tone: "ink", values: b.map((x) => x.latency.p50_ms) },
                {
                  key: "p95",
                  label: "Slow (1 in 20)",
                  tone: "ink2",
                  dashed: true,
                  values: b.map((x) => x.latency.p95_ms),
                },
              ]}
            />
          ) : (
            <p className={styles.quiet}>No timings were recorded in this window.</p>
          )}
          <Numbers
            summary="Show run times as a table"
            head={["Typical", "Slow", "Slowest"]}
            rows={b
              .map((x, i) => ({ key: x.ts, cells: [labels[i] ?? "", fmtMs(x.latency.p50_ms), fmtMs(x.latency.p95_ms), fmtMs(x.latency.max_ms)] }))
              .filter((_, i) => (b[i]?.latency.samples ?? 0) > 0)}
          />
        </Band>

        <Band title="Tokens used" meta={fmtNum(stats.tokens_in_total + stats.tokens_out_total)} style={TOP}>
          {anyTokens ? (
            <BarChart
              caption={`Tokens read and written per ${stats.bucket_size}`}
              labels={labels}
              format={fmtNum}
              series={[
                { key: "in", label: "Read", tone: "faint", values: b.map((x) => x.tokens_in) },
                { key: "out", label: "Written", tone: "ink", values: b.map((x) => x.tokens_out) },
              ]}
            />
          ) : (
            <p className={styles.quiet}>
              No token counts in this window. Some providers don’t report them, and local models
              often don’t.
            </p>
          )}
          <Numbers
            summary="Show tokens as a table"
            head={["Read", "Written"]}
            rows={b
              .map((x, i) => ({ key: x.ts, cells: [labels[i] ?? "", x.tokens_in.toLocaleString(), x.tokens_out.toLocaleString()] }))
              .filter((_, i) => ((b[i]?.tokens_in ?? 0) + (b[i]?.tokens_out ?? 0)) > 0)}
          />
        </Band>
      </BandRow>

      <Band title="How runs ended" meta={`${stats.total_runs} runs`}>
        <MixScale parts={parts} caption={`Outcomes over the last ${rangeLabel}`} />
      </Band>
    </>
  );
}

function Numbers({
  summary,
  head,
  rows,
}: {
  summary: string;
  head: readonly string[];
  /** One row per bucket, keyed by its timestamp; the first cell is the row heading. */
  rows: ReadonlyArray<{ key: string; cells: ReadonlyArray<string | number> }>;
}): React.ReactElement {
  return (
    <details className={styles.numbers}>
      <summary>{summary}</summary>
      {rows.length === 0 ? (
        <p className={styles.quiet}>No readings in this window.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">When</th>
              {head.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <th scope="row">{r.cells[0]}</th>
                {r.cells.slice(1).map((c, j) => (
                  <td key={head[j] ?? j}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </details>
  );
}

function fmtBucketLabel(iso: string, bucket: "hour" | "day"): string {
  const d = new Date(iso);
  if (bucket === "hour") {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function fmtNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return Math.round(n).toString();
}

function fmtMs(ms: number): string {
  if (ms === 0) return "—";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60_000).toFixed(1)}m`;
}

function fmtMsShort(ms: number): string {
  if (ms === 0) return "0";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)}s`;
  return `${(ms / 60_000).toFixed(1)}m`;
}
