"use client";

import * as React from "react";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { StatusMark, type Status } from "@/components/panel/status-mark";
import {
  useHealth,
  useRunStats,
  useRuns,
  useSchedulerStatus,
} from "@/lib/api/hooks";

/**
 * The top edge: 28px of live numbers that are on screen no matter which route
 * is open, each one labelled in the same words the rest of the app uses.
 *
 * Every number here is real. The service marks come from the health poll and
 * the scheduler snapshot, the in-flight count from the runs list filtered to
 * `running`, and the 24-hour totals from the stats endpoint the monitoring
 * page already uses. Nothing on this rail is decorative — a fake tick rate
 * would make the whole surface untrustworthy, which is the opposite of what an
 * instrument panel is for.
 *
 * All four queries are already mounted elsewhere in the app with the same
 * keys, so this costs no extra requests: TanStack dedupes them and the rail
 * simply reads the same cache the routes do.
 */

function Cell({
  label,
  children,
  className,
  title,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  title?: string;
}): React.ReactElement {
  return (
    <div
      title={title}
      className={cn(
        "flex shrink-0 items-center gap-1.5 border-r border-faint px-3",
        className,
      )}
    >
      <span className="text-metadata">{label}</span>
      <span className="text-secondary">{children}</span>
    </div>
  );
}

/** 1.2k / 3.4M rather than 1204 / 3400000 — the rail is 28px tall. */
function compact(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0)}k`;
  return `${(n / 1_000_000).toFixed(1)}M`;
}

export function StatusRail(): React.ReactElement {
  const health = useHealth();
  const scheduler = useSchedulerStatus();
  const running = useRuns({ status: "running", hours: 24, limit: 100 });
  const stats = useRunStats(24, "hour");

  const apiStatus: Status = health.isPending
    ? "queued"
    : health.isError
      ? "failed"
      : "ok";
  const apiLabel = health.isPending
    ? "connecting"
    : health.isError
      ? "unreachable"
      : (health.data?.status ?? "ok");

  // The scheduler snapshot is served BY the API, so it can only be reported as
  // stopped once the API itself is answering — otherwise a backend that is
  // merely still booting reads as a scheduler fault.
  const schedulerUp = scheduler.data?.running ?? false;
  const schedulerStatus: Status = health.isError
    ? "idle"
    : scheduler.isPending
      ? "queued"
      : schedulerUp
        ? "running"
        : "failed";

  const inFlight = running.data?.length ?? 0;
  const jobs = scheduler.data?.jobs.length ?? 0;
  const tokens =
    stats.data === undefined
      ? null
      : stats.data.tokens_in_total + stats.data.tokens_out_total;

  return (
    <header
      data-boot="status-rail"
      aria-label="System status"
      className="flex h-7 shrink-0 items-stretch border-b border-faint bg-panel font-mono text-[10px] uppercase tracking-[0.08em]"
    >
      <Link
        href="/"
        className="flex shrink-0 items-center gap-2 border-r border-faint px-3 text-foreground transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="size-2 bg-accent" aria-hidden />
        <span className="font-semibold tracking-[0.12em]">Agent Platform</span>
      </Link>

      <Cell label="backend" title={`GET /api/v1/health — ${apiLabel}`}>
        <StatusMark status={apiStatus} label={`API ${apiLabel}`} />
        <span className="ml-1.5">{apiLabel}</span>
      </Cell>

      <Cell
        label="scheduler"
        title={`${jobs} scheduled job${jobs === 1 ? "" : "s"}`}
      >
        <StatusMark
          status={schedulerStatus}
          label={schedulerUp ? "Scheduler running" : "Scheduler stopped"}
        />
        <span className="ml-1.5 tabular-nums">
          {jobs} scheduled
        </span>
      </Cell>

      <Cell label="running now" title="Runs currently executing">
        <span className="tabular-nums">{inFlight}</span>
        {inFlight > 0 ? (
          <StatusMark status="running" className="ml-1.5" label="Runs active" />
        ) : null}
      </Cell>

      <Cell
        label="tokens today"
        className="hidden sm:flex"
        title="Tokens in + out over the last 24 hours"
      >
        <span className="tabular-nums">
          {tokens === null ? "—" : compact(tokens)}
        </span>
      </Cell>

      <Cell
        label="runs today"
        className="hidden md:flex"
        title="Runs started in the last 24 hours"
      >
        <span className="tabular-nums">
          {stats.data === undefined ? "—" : compact(stats.data.total_runs)}
        </span>
      </Cell>

      {/* Takes the remaining width so the rail reads as one continuous strip
          rather than a row of chips floating on the canvas. */}
      <div className="min-w-0 flex-1" />
    </header>
  );
}
