"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Magnetic } from "@/components/motion/magnetic";
import { Reveal } from "@/components/motion/reveal";
import { RunDrawer } from "@/components/runs/run-drawer";
import { useRuns } from "@/lib/api/hooks";
import type { RunRead } from "@/lib/api/types";
import { cn } from "@/lib/utils";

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
  { label: "Last 1h", value: 1 },
  { label: "Last 6h", value: 6 },
  { label: "Last 24h", value: 24 },
  { label: "Last 7d", value: 24 * 7 },
] as const;

type TypeFilter = (typeof TYPE_OPTIONS)[number];
type StatusFilter = (typeof STATUS_OPTIONS)[number];

export default function RunsPage(): React.ReactElement {
  const [type, setType] = React.useState<TypeFilter>("any");
  const [status, setStatus] = React.useState<StatusFilter>("any");
  const [hours, setHours] = React.useState<number>(24);
  const [openRun, setOpenRun] = React.useState<RunRead | null>(null);

  const runs = useRuns({
    type: type === "any" ? undefined : type,
    status: status === "any" ? undefined : status,
    hours,
    limit: 100,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-sm text-muted leading-relaxed max-w-2xl">
          Run history with live tail. The list refreshes every 15s. Click any
          row for the full event stream + message log + token / latency rollup.
        </p>
      </div>

      <div className="flex items-center gap-3 flex-wrap text-xs">
        <FilterPills
          label="Type"
          options={TYPE_OPTIONS}
          value={type}
          onChange={(v) => setType(v)}
        />
        <FilterPills
          label="Status"
          options={STATUS_OPTIONS}
          value={status}
          onChange={(v) => setStatus(v)}
        />
        <RangePills value={hours} onChange={setHours} />
        <Magnetic strength={0.4}>
          <button
            onClick={() => runs.refetch()}
            className="flex items-center gap-1.5 rounded-md border border-faint px-3 py-1 text-xs text-muted transition-colors hover:bg-hover hover:text-foreground"
          >
            <RefreshCw className="size-3" strokeWidth={1.75} />
            refresh
          </button>
        </Magnetic>
      </div>

      {runs.isPending ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : runs.isError ? (
        <Card>
          <CardContent className="pt-6 text-sm text-destructive">
            Failed to load runs: {runs.error.message}
          </CardContent>
        </Card>
      ) : runs.data.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-sm text-muted">
            No runs in the selected window.
          </CardContent>
        </Card>
      ) : (
        <Reveal>
          <div className="border border-faint rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b border-faint bg-panel">
                <tr className="text-[10px] uppercase tracking-wider text-muted">
                  <th className="text-left px-4 py-2 font-medium">Run</th>
                  <th className="text-left px-4 py-2 font-medium">Type</th>
                  <th className="text-left px-4 py-2 font-medium">Status</th>
                  <th className="text-left px-4 py-2 font-medium">Trigger</th>
                  <th className="text-left px-4 py-2 font-medium">Created</th>
                  <th className="text-left px-4 py-2 font-medium">Duration</th>
                </tr>
              </thead>
              <tbody>
                {runs.data.map((r, i) => (
                  <tr
                    key={r.id}
                    className={cn(
                      "border-t border-faint cursor-pointer transition-colors duration-150",
                      "hover:bg-hover/60",
                      i % 2 === 0 ? "bg-canvas/30" : "",
                    )}
                    onClick={() => setOpenRun(r)}
                  >
                    <td className="px-4 py-2.5 font-mono text-xs text-muted">
                      {r.id.slice(0, 8)}
                    </td>
                    <td className="px-4 py-2.5 text-xs capitalize">{r.type}</td>
                    <td className="px-4 py-2.5">
                      <Badge
                        variant={
                          r.status === "completed"
                            ? "accent"
                            : r.status === "failed"
                              ? "destructive"
                              : "default"
                        }
                      >
                        {r.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted">{r.trigger_type}</td>
                    <td className="px-4 py-2.5 text-xs text-muted">
                      {fmtRel(r.created_at)}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted">
                      {fmtDuration(r.started_at, r.completed_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>
      )}

      <RunDrawer run={openRun} onClose={() => setOpenRun(null)} />
    </div>
  );
}

interface FilterPillsProps<T extends string> {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
}

function FilterPills<T extends string>({
  label,
  options,
  value,
  onChange,
}: FilterPillsProps<T>): React.ReactElement {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] uppercase tracking-wider text-muted">
        {label}
      </span>
      <div className="flex">
        {options.map((opt) => (
          <button
            key={opt}
            onClick={() => onChange(opt)}
            className={cn(
              "px-2 py-1 border border-faint text-xs capitalize -ml-px transition-colors first:ml-0 first:rounded-l-md last:rounded-r-md",
              value === opt
                ? "bg-accent text-accent-foreground"
                : "text-muted hover:bg-hover hover:text-foreground",
            )}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}

function RangePills({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}): React.ReactElement {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] uppercase tracking-wider text-muted">Range</span>
      <div className="flex">
        {RANGE_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className={cn(
              "px-2 py-1 border border-faint text-xs -ml-px transition-colors first:ml-0 first:rounded-l-md last:rounded-r-md",
              value === opt.value
                ? "bg-accent text-accent-foreground"
                : "text-muted hover:bg-hover hover:text-foreground",
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function fmtRel(iso: string): string {
  const d = new Date(iso);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return `${Math.floor(diff)}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return d.toLocaleString();
}

function fmtDuration(started: string | null, completed: string | null): string {
  if (!started || !completed) return "n/a";
  const ms = new Date(completed).getTime() - new Date(started).getTime();
  if (ms < 0) return "n/a";
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(2)}s`;
  return `${(ms / 60_000).toFixed(2)}m`;
}
