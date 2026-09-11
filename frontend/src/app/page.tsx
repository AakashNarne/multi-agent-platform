"use client";

/**
 * Overview.
 *
 * The question this screen answers is "what is this install doing, and is it
 * healthy". Everything here is subordinate to that, which is why it opens with
 * a fold rather than a row of summary cards: a wall of equal-weight tiles has
 * no answer in it, only numbers. The fold states the answer in a sentence, the
 * dial behind it shows the shape of the day, and the bands below are the
 * detail you go looking for once the sentence has told you where to look.
 *
 * Route hue is chart-1 (CLAUDE.md §route vocabulary), spent on the headline and
 * the dial and nowhere else.
 */

import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CalendarClock,
  Hammer,
  Library,
  Workflow as WorkflowIcon,
} from "lucide-react";
import * as React from "react";

import { Dial, type DialHour } from "@/components/home/dial";
import {
  Band,
  BandRow,
  CountUp,
  Headline,
  Meter,
  Reveal,
  RouteShell,
  StatusMark,
  Tape,
  TapeRow,
  type Status,
} from "@/components/panel";
import {
  useAgents,
  useHealth,
  useRunStats,
  useRuns,
  useSchedulerStatus,
  useTriggers,
  useWorkflows,
} from "@/lib/api/hooks";
import type { AgentRead, RunRead } from "@/lib/api/types";

const HOURS = 24;

const RUN_STATUS: Record<RunRead["status"], Status> = {
  pending: "queued",
  running: "running",
  completed: "ok",
  failed: "failed",
  cancelled: "cancelled",
};

function clock(iso: string | null): string {
  if (iso === null) return "--:--";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function ago(iso: string | null): string {
  if (iso === null) return "never";
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 90) return `${Math.round(seconds)}s ago`;
  const minutes = seconds / 60;
  if (minutes < 90) return `${Math.round(minutes)}m ago`;
  const hours = minutes / 60;
  if (hours < 36) return `${Math.round(hours)}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default function OverviewPage(): React.ReactElement {
  const health = useHealth();
  const agents = useAgents();
  const workflows = useWorkflows();
  const triggers = useTriggers();
  const scheduler = useSchedulerStatus();
  const runs = useRuns({ hours: HOURS, limit: 100 });
  const stats = useRunStats(HOURS, "hour");

  const agentList = React.useMemo(() => agents.data ?? [], [agents.data]);
  const runList = React.useMemo(() => runs.data ?? [], [runs.data]);

  /* The dial's 24 sectors, oldest first. Built from the stats buckets rather
     than from the run list, because the run list is capped at 100 rows and
     would silently under-report a busy day. */
  const hours: DialHour[] = React.useMemo(() => {
    const buckets = stats.data?.buckets ?? [];
    const tail = buckets.slice(-HOURS);
    const padded: DialHour[] = Array.from({ length: HOURS }, () => ({
      runs: 0,
      failed: 0,
    }));
    const offset = HOURS - tail.length;
    tail.forEach((bucket, i) => {
      padded[offset + i] = {
        runs: bucket.runs,
        failed: bucket.status.failed,
      };
    });
    return padded;
  }, [stats.data]);

  const totals = stats.data;
  const settled =
    (totals?.status.completed ?? 0) +
    (totals?.status.failed ?? 0) +
    (totals?.status.cancelled ?? 0);
  const worked =
    settled === 0
      ? null
      : Math.round(((totals?.status.completed ?? 0) / settled) * 100);
  const running = runList.filter((r) => r.status === "running").length;
  const lastRun = runList[0]?.created_at ?? null;
  const tokens = (totals?.tokens_in_total ?? 0) + (totals?.tokens_out_total ?? 0);

  /* The headline is the answer, and it is a real sentence about this install —
     not a label. A route whose h1 reads "Overview" has spent its largest type
     on restating the nav item the operator just clicked. */
  const headline =
    health.isError
      ? "The backend is not answering"
      : running > 0
        ? `${running} ${running === 1 ? "run is" : "runs are"} in flight`
        : (totals?.total_runs ?? 0) > 0
          ? `${totals?.total_runs} runs in the last day`
          : agentList.length > 0
            ? "Everything is idle"
            : "Nothing is set up yet";

  const lede = health.isError
    ? "Start it with `uvicorn app.main:app --reload` from backend/, then this page fills in."
    : agentList.length === 0
      ? "Install a pre-built agent or write your own — both take about a minute."
      : `${agentList.length} ${agentList.length === 1 ? "agent" : "agents"}, ${workflows.data?.length ?? 0} ${(workflows.data?.length ?? 0) === 1 ? "workflow" : "workflows"}, ${triggers.data?.length ?? 0} scheduled. Last activity ${ago(lastRun)}.`;

  return (
    <RouteShell>
      <Hero
        headline={headline}
        lede={lede}
        hours={hours}
        figures={[
          { label: "runs / 24h", value: <CountUp value={totals?.total_runs ?? 0} /> },
          { label: "worked", value: worked === null ? "—" : `${worked}%` },
          { label: "tokens", value: <CountUp value={tokens} /> },
          { label: "in flight", value: <CountUp value={running} /> },
        ]}
      />

      <Reveal>
        <NextSteps
          agents={agentList}
          workflows={workflows.data?.length ?? 0}
          triggers={triggers.data?.length ?? 0}
        />
      </Reveal>

      <Reveal>
      <BandRow cols="3-2">
        <Band
          title="Live log"
          meta={`${runList.length} in ${HOURS}h`}
          flush
        >
          {runList.length === 0 ? (
            <Empty>
              Nothing has run in the last {HOURS} hours. Runs appear here the
              moment they start, whether you started them or a schedule did.
            </Empty>
          ) : (
            <Tape className="max-h-[22rem]" tailKey={runList[0]?.id}>
              {runList.slice(0, 40).map((run) => (
                <TapeRow
                  key={run.id}
                  time={clock(run.created_at)}
                  phase={
                    <StatusMark status={RUN_STATUS[run.status]} label={run.status} />
                  }
                  tone={run.status === "failed" ? "danger" : "default"}
                  figure={run.trigger_type}
                >
                  {run.type} · {run.error ?? run.status}
                </TapeRow>
              ))}
            </Tape>
          )}
        </Band>

        <Band title="This computer">
          <dl className="grid gap-3">
            <Fact
              label="backend"
              status={health.isError ? "failed" : health.isPending ? "queued" : "ok"}
            >
              {health.isError ? "not answering" : (health.data?.status ?? "…")}
            </Fact>
            <Fact
              label="scheduler"
              status={scheduler.data?.running === true ? "ok" : "idle"}
            >
              {scheduler.data?.running === true
                ? `${scheduler.data.jobs.length} job${scheduler.data.jobs.length === 1 ? "" : "s"} armed`
                : "stopped"}
            </Fact>
            <Fact label="agents" status={agentList.length > 0 ? "ok" : "idle"}>
              {agentList.length} configured
            </Fact>
            <Fact
              label="workflows"
              status={(workflows.data?.length ?? 0) > 0 ? "ok" : "idle"}
            >
              {workflows.data?.length ?? 0} defined
            </Fact>
          </dl>
        </Band>
      </BandRow>
      </Reveal>

      <Reveal>
      <BandRow cols="1-1-1">
        <Band title="How runs ended" meta={`${totals?.total_runs ?? 0} total`}>
          {settled === 0 && running === 0 ? (
            <Empty>No runs to summarise yet.</Empty>
          ) : (
            <div className="grid gap-2.5">
              <Meter
                label="completed"
                value={totals?.status.completed ?? 0}
                max={Math.max(1, totals?.total_runs ?? 1)}
              />
              <Meter
                label="failed"
                value={totals?.status.failed ?? 0}
                max={Math.max(1, totals?.total_runs ?? 1)}
                barClassName="bg-state-failed"
              />
              <Meter
                label="cancelled"
                value={totals?.status.cancelled ?? 0}
                max={Math.max(1, totals?.total_runs ?? 1)}
              />
              <Meter
                label="still running"
                value={totals?.status.running ?? 0}
                max={Math.max(1, totals?.total_runs ?? 1)}
                barClassName="bg-state-running"
              />
            </div>
          )}
        </Band>

        <Busiest agents={agentList} runs={runList} />

        <Band
          title="Failures"
          meta={`${runList.filter((r) => r.status === "failed").length} in ${HOURS}h`}
        >
          <Failures runs={runList} agents={agentList} />
        </Band>
      </BandRow>
      </Reveal>
    </RouteShell>
  );
}

/* ------------------------------------------------------------------ */

/**
 * The fold. Full-bleed, taller than a band, and the only place on the route
 * that spends the identity hue at display size.
 *
 * The dial sits BEHIND the text at low contrast rather than beside it: giving
 * it its own column would make the fold a two-up layout competing for the same
 * first glance, and the dial's job is atmosphere plus shape, not readings. Its
 * readings are the figures printed under the lede.
 */
function Hero({
  headline,
  lede,
  hours,
  figures,
}: {
  headline: string;
  lede: string;
  hours: readonly DialHour[];
  figures: ReadonlyArray<{ label: string; value: React.ReactNode }>;
}): React.ReactElement {
  return (
    <Band
      flush
      className="relative isolate overflow-hidden"
      aria-labelledby="overview-headline"
    >
      {/* The dial is the fold's ground, not an ornament in the corner: it is
          centred, oversized, and cropped by the band. A centrepiece parked in
          the right margin reads as a decoration the layout could lose. An
          explicit size is load-bearing — an absolutely positioned box with no
          width is shrink-to-fit, and the canvas measures itself FROM this box,
          so "inset + aspect" alone resolves to zero and nothing renders. */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div className="absolute left-[62%] top-1/2 aspect-square w-[min(140%,56rem)] -translate-x-1/2 -translate-y-1/2">
          <Dial hours={hours} />
        </div>
      </div>

      {/* Legibility scrim. Radial rather than linear because the dial is now
          centred behind the text rather than beside it: a linear fade either
          washes out the far rim or leaves the headline sitting on marks. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            "radial-gradient(115% 90% at 4% 52%, hsl(var(--bg-elevated)) 0%, hsl(var(--bg-elevated) / 0.94) 34%, hsl(var(--bg-elevated) / 0.55) 58%, transparent 78%)",
        }}
      />

      <div className="relative z-10 flex min-h-[30rem] flex-col justify-center gap-6 p-8 sm:min-h-[38rem] sm:p-14">
        <Headline
          className="max-w-[15ch] text-hero font-semibold text-display-1"
          as="h1"
        >
          {headline}
        </Headline>

        <p className="max-w-[54ch] text-lede text-muted">{lede}</p>

        {/* Hairline-separated rather than boxed. Four tiles here would be the
            summary-card row this fold exists to replace. */}
        <dl className="flex flex-wrap items-stretch gap-x-8 gap-y-5 pt-2">
          {figures.map((figure, i) => (
            <div
              key={figure.label}
              className={
                i === 0
                  ? "min-w-[7rem] pr-2"
                  : "min-w-[7rem] border-l border-faint pl-8"
              }
            >
              <dt className="font-mono text-label uppercase text-metadata">
                {figure.label}
              </dt>
              <dd className="font-display text-title tabular-nums text-foreground">
                {figure.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="flex flex-wrap gap-2 pt-3">
          <Link
            href="/agents"
            className="inline-flex items-center gap-2 rounded-control bg-accent px-3.5 py-2 text-dense font-medium text-accent-foreground transition-transform hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Bot className="size-4" strokeWidth={1.75} aria-hidden />
            Build an agent
          </Link>
          <Link
            href="/library"
            className="inline-flex items-center gap-2 rounded-control border border-faint px-3.5 py-2 text-dense text-muted transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Library className="size-4" strokeWidth={1.75} aria-hidden />
            Browse pre-built
          </Link>
        </div>
      </div>
    </Band>
  );
}

/**
 * Setup progress, derived from what the install actually contains rather than
 * from a stored checklist — so it is correct on a fresh machine, correct after
 * a restore, and cannot drift from reality.
 */
function NextSteps({
  agents,
  workflows,
  triggers,
}: {
  agents: readonly AgentRead[];
  workflows: number;
  triggers: number;
}): React.ReactElement | null {
  const steps = [
    {
      label: "Install a pre-built agent",
      done: agents.some((a) => a.template_id !== null),
      href: "/library",
      icon: Library,
    },
    {
      label: "Write one of your own",
      done: agents.some((a) => a.template_id === null),
      href: "/agents",
      icon: Bot,
    },
    {
      label: "Chain agents into a workflow",
      done: workflows > 0,
      href: "/workflows",
      icon: WorkflowIcon,
    },
    {
      label: "Put it on a schedule",
      done: triggers > 0,
      href: "/schedules",
      icon: CalendarClock,
    },
  ];

  const remaining = steps.filter((s) => !s.done);
  // Finished installs do not need a checklist of things they have already done.
  if (remaining.length === 0) return null;

  return (
    <Band
      title="What to do next"
      meta={`${steps.length - remaining.length} of ${steps.length} done`}
      flush
    >
      <ul className="divide-y divide-faint">
        {steps.map((step) => (
          <li key={step.label}>
            <Link
              href={step.href}
              className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-hover"
            >
              <span
                aria-hidden
                className={
                  step.done
                    ? "grid size-5 shrink-0 place-items-center rounded-mark bg-state-success/15 font-mono text-label text-success"
                    : "grid size-5 shrink-0 place-items-center rounded-mark border border-faint font-mono text-label text-metadata"
                }
              >
                {step.done ? "✓" : ""}
              </span>
              <step.icon
                className="size-4 shrink-0 text-metadata"
                strokeWidth={1.75}
                aria-hidden
              />
              <span
                className={
                  step.done
                    ? "flex-1 text-dense text-metadata line-through"
                    : "flex-1 text-dense text-foreground"
                }
              >
                {step.label}
              </span>
              <ArrowRight
                className="size-4 shrink-0 -translate-x-1 text-metadata opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100"
                strokeWidth={1.75}
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ul>
    </Band>
  );
}

function Busiest({
  agents,
  runs,
}: {
  agents: readonly AgentRead[];
  runs: readonly RunRead[];
}): React.ReactElement {
  const byTarget = new Map<string, number>();
  for (const run of runs) {
    if (run.type !== "agent") continue;
    byTarget.set(run.target_id, (byTarget.get(run.target_id) ?? 0) + 1);
  }
  const rows = [...byTarget.entries()]
    .map(([id, count]) => ({
      name: agents.find((a) => a.id === id)?.name ?? id.slice(0, 8),
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const peak = Math.max(1, ...rows.map((r) => r.count));

  return (
    <Band title="Busiest agents" meta={`${rows.length} shown`}>
      {rows.length === 0 ? (
        <Empty>No agent has run in the last {HOURS} hours.</Empty>
      ) : (
        <div className="grid gap-2.5">
          {rows.map((row) => (
            <Meter key={row.name} label={row.name} value={row.count} max={peak} />
          ))}
        </div>
      )}
    </Band>
  );
}

function Failures({
  runs,
  agents,
}: {
  runs: readonly RunRead[];
  agents: readonly AgentRead[];
}): React.ReactElement {
  const failed = runs.filter((r) => r.status === "failed").slice(0, 6);
  if (failed.length === 0) {
    return <Empty>Nothing has failed. That is the good case.</Empty>;
  }
  return (
    <ul className="grid gap-3">
      {failed.map((run) => (
        <li key={run.id} className="grid gap-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-dense text-foreground">
              {agents.find((a) => a.id === run.target_id)?.name ?? run.type}
            </span>
            <span className="shrink-0 font-mono text-label text-metadata">
              {clock(run.created_at)}
            </span>
          </div>
          <p className="line-clamp-2 font-mono text-label text-destructive">
            {run.error ?? "no message recorded"}
          </p>
        </li>
      ))}
    </ul>
  );
}

function Fact({
  label,
  status,
  children,
}: {
  label: string;
  status: Status;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="font-mono text-label uppercase text-metadata">{label}</dt>
      <dd className="flex items-center gap-2 text-dense text-foreground">
        <StatusMark status={status} label={status} />
        {children}
      </dd>
    </div>
  );
}

/**
 * An empty state is a sentence explaining what would put something here, not
 * the word "empty". It is the only copy some operators will ever read about a
 * feature, so it is where the feature gets explained.
 */
function Empty({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <div className="flex items-center gap-3 px-5 py-6 text-dense text-metadata">
      <Hammer className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
      <p className="max-w-[48ch]">{children}</p>
    </div>
  );
}
