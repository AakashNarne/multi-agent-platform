"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bot,
  Sparkles,
  Workflow as WorkflowIcon,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { Band, BandRow, RouteShell } from "@/components/panel/route";
import { headlineIn } from "@/lib/motion/sequences";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { Instrument, InstrumentReadout } from "@/components/panel/instrument";
import { Schematic } from "@/components/panel/schematic";
import { Meter } from "@/components/panel/meter";
import { Readout } from "@/components/panel/readout";
import { Sparkline } from "@/components/panel/sparkline";
import { StatusMark } from "@/components/panel/status-mark";
import { Tape, TapeRow } from "@/components/panel/tape";
import { Button } from "@/components/ui/button";
import { CountUp } from "@/components/motion/count-up";
import {
  clockTime,
  duration,
  relativeTime,
  runStatus,
  statusWord,
} from "@/components/runs/run-status";
import {
  useAgents,
  useHealth,
  useRunStats,
  useRuns,
  useSchedulerStatus,
  useTools,
  useTriggers,
  useWorkflows,
} from "@/lib/api/hooks";
import type { RunRead, StatsBucket } from "@/lib/api/types";

/**
 * Home: what this computer is doing right now, and what it did today.
 *
 * The words on this screen are the point of the rewrite. It used to be titled
 * "Control", with a lede about "the install" and bands called status mix,
 * busiest and throughput — vocabulary that is precise if you built the thing
 * and opaque if you bought it. Every string here is now the plainest true
 * sentence available, and nothing was removed to get there: the log, the
 * service column, the aggregates and the per-hour strips are all still here,
 * under names that say what they are.
 *
 * The other change is that the screen now has one thing to do. A dashboard
 * whose only affordances are four equal-weight links at the bottom of a scroll
 * tells a new owner nothing about what to do next; the primary action is a real
 * button in the masthead, and the "what to do next" band tracks which steps
 * this install has actually taken.
 */

/**
 * Status colours for the activity meters. The panel's `--state-*` roles, not
 * the accent — a failed run and a selected row must never be the same colour.
 */
const STATUS_BAR: Record<RunRead["status"], string> = {
  completed: "bg-state-success",
  running: "bg-state-running",
  pending: "bg-state-awaiting",
  failed: "bg-state-failed",
  cancelled: "bg-state-idle",
};

const CAPACITY: ReadonlyArray<{
  label: string;
  href: string;
  icon: LucideIcon;
}> = [
  { label: "agents", href: "/agents", icon: Bot },
  { label: "workflows", href: "/workflows", icon: WorkflowIcon },
  { label: "automations", href: "/automations", icon: Zap },
  { label: "tools", href: "/agents?tab=tools", icon: Wrench },
];

/**
 * The next-step list. Ordered by what a new install needs first, and each entry
 * knows whether it is already done, so the band reads as progress rather than
 * as four permanent adverts.
 */
interface NextStep {
  label: string;
  hint: string;
  href: string;
  icon: LucideIcon;
  done: boolean;
}

/** "14:00" for a bucket timestamp, for the instrument's axis. */
function bucketHour(bucket: StatsBucket | undefined): string {
  if (bucket === undefined) return "";
  const date = new Date(bucket.ts);
  return Number.isNaN(date.getTime())
    ? ""
    : `${String(date.getHours()).padStart(2, "0")}:00`;
}

export default function HomePage(): React.ReactElement {
  const agents = useAgents();
  const workflows = useWorkflows();
  const triggers = useTriggers();
  const tools = useTools();
  const scheduler = useSchedulerStatus();
  const health = useHealth();
  const runs = useRuns({ hours: 24, limit: 100 });
  const stats = useRunStats(24, "hour");

  const counts: Record<string, number | null | undefined> = {
    agents: agents.data?.length ?? null,
    workflows: workflows.data?.length ?? null,
    automations: triggers.data?.length ?? null,
    tools: tools.data?.length ?? null,
  };

  const recent = (runs.data ?? []).slice(0, 40);
  const jobs = scheduler.data?.jobs ?? [];
  const buckets = stats.data?.buckets ?? [];

  // The aggregate half of the screen. Same window as the log, so the two never
  // disagree about what "today" means.
  const recent24 = runs.data ?? [];

  const targetName = (r: RunRead): string => {
    const list = r.type === "agent" ? agents.data : workflows.data;
    return (
      list?.find((x) => x.id === r.target_id)?.name ??
      `${r.target_id.slice(0, 8)}…`
    );
  };

  const statusCounts = new Map<RunRead["status"], number>();
  const targetCounts = new Map<string, number>();
  for (const r of recent24) {
    statusCounts.set(r.status, (statusCounts.get(r.status) ?? 0) + 1);
    const name = targetName(r);
    targetCounts.set(name, (targetCounts.get(name) ?? 0) + 1);
  }

  const statusMix = [...statusCounts.entries()].sort((a, b) => b[1] - a[1]);
  const statusMax = statusMix[0]?.[1] ?? 0;
  const busiest = [...targetCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const busiestMax = busiest[0]?.[1] ?? 0;
  const failures = recent24.filter((r) => r.status === "failed").slice(0, 6);

  const running = recent24.filter((r) => r.status === "running").length;
  const finished = recent24.filter((r) => r.status === "completed").length;
  const totalTokens =
    (stats.data?.tokens_in_total ?? 0) + (stats.data?.tokens_out_total ?? 0);

  // The instrument's rail carries the one ratio that matters on this screen:
  // of everything that finished today, how much of it worked.
  const settled = recent24.filter(
    (r) => r.status === "completed" || r.status === "failed",
  ).length;

  const lastRun = recent24[0];
  const quiet = recent24.length === 0;

  // First launch: nothing has ever run and nothing has been built. The
  // instrument would be honest and useless here, so the screen explains the
  // product instead. Anything else — agents but no runs, a quiet day — keeps
  // the instrument, which says "nothing yet" in its own words.
  const firstLaunch =
    quiet && (counts.agents ?? 0) === 0 && (counts.workflows ?? 0) === 0;

  const steps: readonly NextStep[] = [
    {
      label: "Try a pre-built agent",
      hint: "Pick one and chat with it. Nothing to set up.",
      href: "/agents?tab=browse",
      icon: Sparkles,
      done: recent24.length > 0,
    },
    {
      label: "Create your own agent",
      hint: "Give it a job, the tools it needs, and a memory.",
      href: "/agents",
      icon: Bot,
      done: (counts.agents ?? 0) > 0,
    },
    {
      label: "Chain agents into a workflow",
      hint: "Hand one agent's answer to the next one.",
      href: "/workflows",
      icon: WorkflowIcon,
      done: (counts.workflows ?? 0) > 0,
    },
    {
      label: "Run it on a schedule",
      hint: "Every morning, or whenever something calls in.",
      href: "/automations",
      icon: Zap,
      done: (counts.automations ?? 0) > 0,
    },
  ];

  // The headline is the news, not the room's name. "Home" over a dashboard is
  // a label for a place the sidebar already highlighted; the sentence the
  // operator actually wants is the state of the machine, at the size the eye
  // lands on first.
  const headline =
    running > 0
      ? `${running} running right now`
      : recent24.length > 0
        ? `${recent24.length} runs today`
        : "Nothing has run yet";

  // Deliberately not "runs today" — the headline just said that, and a figure
  // that repeats the headline is a figure that tells you nothing.
  const figures: ReadonlyArray<{ label: string; value: React.ReactNode }> = [
    {
      label: "last run",
      value:
        lastRun === undefined ? "—" : `${relativeTime(lastRun.created_at)} ago`,
    },
    { label: "worked", value: settled === 0 ? "—" : `${Math.round((finished / settled) * 100)}%` },
    { label: "tokens today", value: totalTokens.toLocaleString() },
    { label: "agents", value: <CountUp value={counts.agents ?? 0} /> },
  ];

  return (
    <RouteShell>
      {/*
        The fold. One object, at the size an object has to be before it reads
        as an object: the trace runs the full width of the window with nothing
        framing it, the headline sits on top of it, and the whole thing bleeds
        past the page gutter so the ground it stands on is the app's ground.

        This is the correction to the first pass, where the same instrument was
        220px inside a bordered card, four boxes deep into a grid. Every other
        decision — glow, gradient, hero type — is downstream of scale. Small and
        boxed cannot be fixed by tuning; it has to be big first.
      */}
      <section className="relative -mx-3 -mt-3 overflow-hidden sm:-mx-4 sm:-mt-4">
        <HeroBloom />

        <div className="relative flex flex-col gap-6 px-6 pb-2 pt-10 lg:px-10 lg:pt-14">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <Headline key={headline} text={headline} />
              <p className="mt-4 max-w-[46ch] text-body text-secondary">
                What this computer is doing right now, and everything it did in
                the last twenty-four hours.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button asChild size="lg">
                <Link href="/agents">
                  <Bot />
                  Create an agent
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/agents?tab=browse">Browse pre-built</Link>
              </Button>
            </div>
          </div>

          {/* Figures, not stat boxes. Four numbers on the ground at display
              size read as instrumentation; the same four in bordered cells read
              as a template. */}
          <dl className="flex flex-wrap gap-x-10 gap-y-4">
            {figures.map((f) => (
              <div key={f.label} className="min-w-0">
                <dt className="font-mono text-label uppercase text-metadata">
                  {f.label}
                </dt>
                <dd className="mt-0.5 font-mono text-display tabular-nums text-foreground">
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {firstLaunch ? (
          <div className="relative">
            <Schematic hue={1} />
            <div className="flex flex-wrap items-center gap-2 px-6 pb-10 lg:px-10">
              <Button asChild size="lg">
                <Link href="/agents?tab=browse">
                  <Sparkles />
                  Start with a pre-built agent
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/agents">Create your own</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="relative pb-6">
            <Instrument
              bare
              hue={1}
              height={340}
              live={running > 0}
              className="px-6 lg:px-10"
              series={{
                values: buckets.map((b) => b.runs),
                label: "Runs started per hour over the last 24 hours",
              }}
              rail={{
                label:
                  settled === 0
                    ? "nothing finished yet"
                    : `${Math.round((finished / settled) * 100)}% worked`,
                value: finished,
                max: Math.max(1, settled),
              }}
              ticks={
                buckets.length === 0
                  ? undefined
                  : [
                      bucketHour(buckets[0]),
                      bucketHour(buckets[Math.floor(buckets.length / 2)]),
                      bucketHour(buckets[buckets.length - 1]),
                    ]
              }
              projection={
                quiet
                  ? "Nothing has run yet. Every run you start shows up here, hour by hour."
                  : lastRun === undefined
                    ? undefined
                    : `Last run ${relativeTime(lastRun.created_at)} ago.`
              }
              caption="runs per hour · last 24 hours"
              readouts={
                <>
                  <InstrumentReadout
                    label="busiest hour"
                    value={Math.max(0, ...buckets.map((b) => b.runs))}
                    hint="runs"
                  />
                  <InstrumentReadout
                    label="tokens sent"
                    value={(stats.data?.tokens_in_total ?? 0).toLocaleString()}
                  />
                  <InstrumentReadout
                    label="tokens received"
                    value={(stats.data?.tokens_out_total ?? 0).toLocaleString()}
                  />
                </>
              }
            />
          </div>
        )}
      </section>

      {/*
        The next step, above the aggregates rather than at the bottom of the
        scroll. On a fresh install this is the only band with anything in it,
        and burying it under five empty summaries is exactly how the old
        dashboard managed to be both busy and useless.
      */}
      <Band
        title="What to do next"
        meta={`${steps.filter((s) => s.done).length} of ${steps.length} done`}
      >
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <li key={step.label}>
                <Link
                  href={step.href}
                  className="group flex h-full items-start gap-3 rounded-surface border border-faint px-4 py-4 transition-all duration-motion-standard ease-morph hover:-translate-y-px hover:bg-hover hover:shadow-lift focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <Icon
                    className={stepGlyph(step.done)}
                    strokeWidth={1.75}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="min-w-0 truncate text-dense text-foreground">
                        {step.label}
                      </span>
                      {step.done ? (
                        <span className="shrink-0 font-mono text-label uppercase text-state-success">
                          done
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-dense text-muted">
                      {step.hint}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Band>

      <BandRow cols="3-2">
        <Band
          flush
          title="Live log"
          meta={
            <>
              <span className="tabular-nums">{recent.length} runs today</span>
              <Link
                href="/activity"
                className="rounded-control border border-faint px-1.5 py-0.5 transition-colors duration-motion-standard ease-morph hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring"
              >
                open
              </Link>
            </>
          }
        >
          <Tape tailKey={recent.length} className="max-h-[26rem]">
            {recent.length === 0 ? (
              <p className="p-3 text-dense text-muted">
                {runs.isPending
                  ? "Loading…"
                  : "Nothing has run in the last 24 hours."}
              </p>
            ) : (
              recent.map((r) => (
                <TapeRow
                  key={r.id}
                  time={clockTime(r.created_at)}
                  phase={r.type}
                  figure={duration(r.started_at, r.completed_at)}
                  tone={r.status === "failed" ? "danger" : "default"}
                >
                  <span className="inline-flex items-center gap-2">
                    <StatusMark status={runStatus(r.status)} />
                    <span className="text-secondary">{targetName(r)}</span>
                    <span className="text-secondary">{statusWord(r.status)}</span>
                    <span className="text-metadata">
                      {relativeTime(r.created_at)} ago
                    </span>
                  </span>
                </TapeRow>
              ))
            )}
          </Tape>
        </Band>

        <Band title="This computer" bodyClassName="p-4">
          <Readout label="backend">
            <span className="inline-flex items-center gap-2">
              {health.isError
                ? "not running"
                : health.isPending
                  ? "connecting"
                  : "running"}
              <StatusMark
                status={
                  health.isPending ? "queued" : health.isError ? "failed" : "ok"
                }
              />
            </span>
          </Readout>
          <Readout label="scheduler">
            <span className="inline-flex items-center gap-2">
              {scheduler.data?.running ? "running" : "stopped"}
              <StatusMark
                status={
                  scheduler.isPending
                    ? "queued"
                    : scheduler.data?.running
                      ? "running"
                      : "failed"
                }
              />
            </span>
          </Readout>
          <Readout label="scheduled jobs">{jobs.length}</Readout>
          {jobs.map((j) => (
            <Readout key={j.id} label={`↳ ${j.id.slice(0, 8)}`} leader={false}>
              <span className="text-metadata">{j.next_run_time ?? "idle"}</span>
            </Readout>
          ))}

          <div className="mt-3 grid grid-cols-2 gap-x-4 border-t border-faint pt-2">
            {CAPACITY.map((c) => {
              const Icon = c.icon;
              const value = counts[c.label] ?? null;
              return (
                <Link
                  key={c.label}
                  href={c.href}
                  className="flex items-baseline gap-2 py-1 transition-colors duration-motion-standard ease-morph hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <Icon
                    className="size-3 shrink-0 translate-y-0.5 text-metadata"
                    strokeWidth={1.75}
                  />
                  <span className="font-mono text-label uppercase text-metadata">
                    {c.label}
                  </span>
                  <span
                    aria-hidden
                    className="min-w-2 flex-1 translate-y-[-3px] self-center border-b border-dotted border-faint"
                  />
                  <span className="font-mono text-dense tabular-nums text-foreground">
                    {value === null ? "—" : <CountUp value={value} />}
                  </span>
                </Link>
              );
            })}
          </div>
        </Band>
      </BandRow>

      <BandRow cols="1-1-1">
        <Band title="How runs ended" meta={`${recent24.length} today`}>
          {statusMix.length === 0 ? (
            <p className="py-1 text-dense text-muted">
              {runs.isPending ? "Loading…" : "Nothing has run today."}
            </p>
          ) : (
            statusMix.map(([status, n]) => (
              <Meter
                key={status}
                label={statusWord(status)}
                value={n}
                max={statusMax}
                barClassName={STATUS_BAR[status]}
              />
            ))
          )}
        </Band>

        <Band title="Most used" meta={`${busiest.length} shown`}>
          {busiest.length === 0 ? (
            <p className="py-1 text-dense text-muted">Nothing has run today.</p>
          ) : (
            busiest.map(([name, n]) => (
              <Meter key={name} label={name} value={n} max={busiestMax} />
            ))
          )}
        </Band>

        <Band title="Failures" meta={`${failures.length} today`}>
          {failures.length === 0 ? (
            <p className="py-1 text-dense text-muted">
              None — everything finished cleanly.
            </p>
          ) : (
            <div className="border-t border-faint/40">
              {failures.map((r) => (
                <TapeRow
                  key={r.id}
                  time={clockTime(r.created_at)}
                  phase={r.type}
                  tone="danger"
                >
                  {targetName(r)}
                </TapeRow>
              ))}
            </div>
          )}
        </Band>
      </BandRow>

      <Band title="Work done today" meta={`${stats.data?.total_runs ?? 0} runs`}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Strip
            label="runs each hour"
            values={buckets.map((b) => b.runs)}
            caption="Runs started per hour over the last 24 hours"
          />
          <Strip
            label="tokens sent each hour"
            values={buckets.map((b) => b.tokens_in)}
            caption="Prompt tokens per hour over the last 24 hours"
          />
          <Strip
            label="tokens received each hour"
            values={buckets.map((b) => b.tokens_out)}
            caption="Completion tokens per hour over the last 24 hours"
          />
        </div>
      </Band>
    </RouteShell>
  );
}

/**
 * The bloom behind the fold. Two soft radial washes in the route hue, sitting
 * under everything and painting nothing else — this is what gives the hero
 * depth without a single border, and it is the one place in the app where a
 * decorative gradient earns its keep.
 */
function HeroBloom(): React.ReactElement {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundImage: [
          "radial-gradient(60rem 26rem at 18% 0%, hsl(var(--chart-1-glow) / 0.22), transparent 70%)",
          "radial-gradient(48rem 24rem at 92% 40%, hsl(var(--chart-1-glow) / 0.13), transparent 72%)",
        ].join(", "),
      }}
    />
  );
}

/**
 * The one hero headline, split per character on mount.
 *
 * Its own component rather than a line inside the page because the split has to
 * re-run whenever the text changes — the headline is live data ("2 running
 * right now" becomes "6 runs today"), so a mount-only effect would animate the
 * first value and then silently swap the rest in.
 */
function Headline({ text: value }: { text: string }): React.ReactElement {
  const scope = useAnimeScope<HTMLHeadingElement>((self) => {
    const root = self.root;
    if (root === null || root === undefined) return;
    if (!(root instanceof HTMLElement)) return;
    const split = headlineIn(root);
    if (split === null) return;
    return () => split.revert();
  }, [value]);

  return (
    <h1
      ref={scope.ref}
      className="max-w-[16ch] text-balance font-display text-hero font-semibold text-foreground"
    >
      {value}
    </h1>
  );
}

/** A step's glyph: green once the step is behind the operator, grey before. */
function stepGlyph(done: boolean): string {
  return done
    ? "size-4 shrink-0 translate-y-0.5 text-state-success"
    : "size-4 shrink-0 translate-y-0.5 text-metadata transition-colors group-hover:text-accent-text";
}

function Strip({
  label,
  values,
  caption,
}: {
  label: string;
  values: readonly number[];
  caption: string;
}): React.ReactElement {
  const last = values.at(-1) ?? 0;
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-baseline justify-between gap-2 font-mono text-label uppercase">
        <span className="text-metadata">{label}</span>
        <span className="tabular-nums text-secondary">
          {last.toLocaleString()}
        </span>
      </div>
      <Sparkline values={values} height={40} label={caption} />
    </div>
  );
}
