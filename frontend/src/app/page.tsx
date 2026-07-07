"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bot,
  Sparkles,
  Workflow as WorkflowIcon,
  Zap,
  Wrench,
  PlayCircle,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";

import { CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Reveal } from "@/components/motion/reveal";
import { CountUp } from "@/components/motion/count-up";
import { InteractiveCard } from "@/components/motion/interactive-card";
import { Magnetic } from "@/components/motion/magnetic";
import { cn } from "@/lib/utils";
import {
  useAgents,
  useSchedulerStatus,
  useTools,
  useTriggers,
  useWorkflows,
} from "@/lib/api/hooks";

interface Tile {
  label: string;
  href: string;
  icon: LucideIcon;
  value: number | null;
  loading: boolean;
}

function Counter({ tile, index }: { tile: Tile; index: number }): React.ReactElement {
  const Icon = tile.icon;
  return (
    <Reveal index={index}>
      <Link
        href={tile.href}
        className="group block rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
      >
        <InteractiveCard
          tilt
          className="p-5 transition-colors duration-200 group-hover:border-muted/40 group-hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <CardTitle>{tile.label}</CardTitle>
            <Icon
              className="size-4 text-muted transition-colors group-hover:text-accent"
              strokeWidth={1.75}
            />
          </div>
          <div className="mt-3 text-4xl font-semibold tracking-tight tabular-nums">
            {tile.loading ? (
              <Skeleton className="h-10 w-14" />
            ) : tile.value === null ? (
              <span className="text-muted">-</span>
            ) : (
              <CountUp value={tile.value} />
            )}
          </div>
          <span className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-accent transition-transform duration-300 group-hover:scale-x-100" />
        </InteractiveCard>
      </Link>
    </Reveal>
  );
}

const QUICK_ACTIONS: ReadonlyArray<{
  label: string;
  desc: string;
  href: string;
  icon: LucideIcon;
}> = [
  { label: "Try a pre-built agent", desc: "Pick one, chat with it — no setup", href: "/agents", icon: Sparkles },
  { label: "Create an agent", desc: "Role, tools, memory, LLM config", href: "/my-agents", icon: Bot },
  { label: "Build a workflow", desc: "Wire agents into a DAG", href: "/workflows", icon: WorkflowIcon },
  { label: "Inspect runs", desc: "Live event tail and token rollup", href: "/runs", icon: PlayCircle },
];

export default function DashboardPage(): React.ReactElement {
  const agents = useAgents();
  const workflows = useWorkflows();
  const triggers = useTriggers();
  const tools = useTools();
  const scheduler = useSchedulerStatus();

  const tiles: Tile[] = [
    { label: "Agents", href: "/my-agents", icon: Bot, value: agents.data?.length ?? null, loading: agents.isPending },
    { label: "Workflows", href: "/workflows", icon: WorkflowIcon, value: workflows.data?.length ?? null, loading: workflows.isPending },
    { label: "Triggers", href: "/triggers", icon: Zap, value: triggers.data?.length ?? null, loading: triggers.isPending },
    { label: "Tools", href: "/tools", icon: Wrench, value: tools.data?.length ?? null, loading: tools.isPending },
  ];

  const jobCount = scheduler.data?.jobs.length ?? 0;
  const running = scheduler.data?.running ?? false;

  return (
    <div className="space-y-8">
      <Reveal>
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight">
            Your platform at a glance
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Everything running on this install. Open any tile to manage it, or
            jump straight into a common task below.
          </p>
        </div>
      </Reveal>

      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {tiles.map((t, i) => (
          <Counter key={t.label} tile={t} index={i} />
        ))}
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Reveal index={1} className="lg:col-span-3">
          <InteractiveCard className="h-full p-5">
            <div className="flex items-center justify-between">
              <CardTitle>Scheduler</CardTitle>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 font-mono text-[11px]",
                  running ? "text-accent" : "text-muted",
                )}
              >
                <span className="relative grid size-2 place-items-center">
                  {running ? (
                    <span className="absolute size-2 rounded-full bg-accent animate-ping-soft" />
                  ) : null}
                  <span
                    className={cn(
                      "relative size-2 rounded-full",
                      running ? "bg-accent" : "bg-muted",
                    )}
                  />
                </span>
                {running ? "running" : "stopped"}
              </span>
            </div>

            <div className="mt-3 text-sm text-muted">
              {jobCount} active cron job{jobCount === 1 ? "" : "s"}
            </div>

            {scheduler.data && jobCount > 0 ? (
              <ul className="mt-4 space-y-1.5 text-xs">
                {scheduler.data.jobs.map((j) => (
                  <li
                    key={j.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-faint bg-canvas/60 px-3 py-2"
                  >
                    <span className="truncate font-mono text-muted">
                      {j.id.slice(0, 8)}
                    </span>
                    <span className="flex-1 truncate text-muted">{j.trigger}</span>
                    <span className="shrink-0 font-mono text-muted/80">
                      {j.next_run_time ?? "idle"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4 rounded-md border border-dashed border-faint px-3 py-6 text-center text-xs text-muted">
                No scheduled jobs. Add a cron trigger to run a workflow on a
                schedule.
              </div>
            )}
          </InteractiveCard>
        </Reveal>

        <Reveal index={2} className="lg:col-span-2">
          <InteractiveCard className="h-full p-5">
            <CardTitle>Quick actions</CardTitle>
            <div className="mt-4 flex flex-col gap-2">
              {QUICK_ACTIONS.map((a) => {
                const Icon = a.icon;
                return (
                  <Link
                    key={a.label}
                    href={a.href}
                    className="group flex items-center gap-3 rounded-md border border-faint bg-canvas/40 px-3 py-2.5 transition-colors hover:border-muted/40 hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                  >
                    <Magnetic strength={0.5}>
                      <span className="grid size-8 shrink-0 place-items-center rounded-md border border-faint bg-panel text-muted transition-colors group-hover:border-accent/40 group-hover:text-accent">
                        <Icon className="size-4" strokeWidth={1.75} />
                      </span>
                    </Magnetic>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{a.label}</span>
                      <span className="block truncate text-xs text-muted">
                        {a.desc}
                      </span>
                    </span>
                    <ArrowUpRight className="size-4 shrink-0 text-muted opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </Link>
                );
              })}
            </div>
          </InteractiveCard>
        </Reveal>
      </section>
    </div>
  );
}
