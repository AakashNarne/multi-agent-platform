"use client";

/**
 * Overview: what this install is doing right now, and whether it is healthy.
 * The headline is a sentence about this install, the agent dials show the
 * shape of each agent's day, and the timeline pill pins the whole day to the
 * bottom of the screen with anything that needs you beside it.
 */

import Link from "next/link";
import * as React from "react";

import { Band, BandRow, Fold, Readout, RouteShell, Tape, TapeRow } from "@/components/panel";
import { AgentInstrument, AgentInstrumentGrid } from "@/components/instrument/agent-instrument";
import { DayTimeline } from "@/components/instrument/day-timeline";
import { todaysMarks } from "@/components/instrument/run-marks";
import { StatusChip } from "@/components/instrument/status-chip";
import { dayFraction, useNow } from "@/components/instrument/use-now";
import { runStatus } from "@/components/runs/run-status";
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

import styles from "./page.module.css";

const HOURS = 24;

function clock(iso: string | null): string {
  if (iso === null) return "--:--";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

function ago(iso: string | null): string {
  if (iso === null) return "never";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 90) return `${Math.round(s)}s ago`;
  const m = s / 60;
  if (m < 90) return `${Math.round(m)}m ago`;
  const h = m / 60;
  if (h < 36) return `${Math.round(h)}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export default function OverviewPage(): React.ReactElement {
  const now = useNow();
  const health = useHealth();
  const agents = useAgents();
  const workflows = useWorkflows();
  const triggers = useTriggers();
  const scheduler = useSchedulerStatus();
  const runs = useRuns({ hours: HOURS, limit: 200 });
  const stats = useRunStats(HOURS, "hour");

  const agentList = React.useMemo(() => agents.data ?? [], [agents.data]);
  const runList = React.useMemo(() => runs.data ?? [], [runs.data]);

  const runsByAgent = React.useMemo(() => {
    const map = new Map<string, RunRead[]>();
    for (const r of runList) {
      if (r.type !== "agent") continue;
      const list = map.get(r.target_id) ?? [];
      list.push(r);
      map.set(r.target_id, list);
    }
    return map;
  }, [runList]);

  const running = runList.filter((r) => r.status === "running");
  const failed = runList.filter((r) => r.status === "failed");
  const totals = stats.data;
  const settled = (totals?.status.completed ?? 0) + (totals?.status.failed ?? 0) + (totals?.status.cancelled ?? 0);
  const worked = settled === 0 ? null : Math.round(((totals?.status.completed ?? 0) / settled) * 100);
  const lastRun = runList[0]?.created_at ?? null;

  const nameOf = (r: RunRead): string =>
    r.type === "agent"
      ? (agentList.find((a) => a.id === r.target_id)?.name ?? "Deleted agent")
      : (workflows.data?.find((w) => w.id === r.target_id)?.name ?? "Workflow");

  const firstRunning = running[0];
  const headline = health.isError
    ? "The local engine isn’t answering"
    : firstRunning
      ? running.length === 1
        ? `${nameOf(firstRunning)} is working`
        : `${running.length} agents are working`
      : failed.length > 0
        ? `${failed.length} ${failed.length === 1 ? "run needs" : "runs need"} a look`
        : (totals?.total_runs ?? 0) > 0
          ? "All quiet. Everything finished."
          : agentList.length > 0
            ? "Everything is idle"
            : "Nothing is set up yet";

  const lede = health.isError
    ? "Nothing below can update until it’s back. Start the backend, and this page reconnects on its own."
    : agentList.length === 0
      ? "Install a prebuilt agent or write your own. Either takes about a minute."
      : `${agentList.length} ${agentList.length === 1 ? "agent" : "agents"}, ${workflows.data?.length ?? 0} ${(workflows.data?.length ?? 0) === 1 ? "workflow" : "workflows"}, ${triggers.data?.length ?? 0} on a schedule. Last activity ${ago(lastRun)}.`;

  const dayMarks = now === null ? [] : todaysMarks(runList, now);
  const scheduled =
    now === null
      ? []
      : (scheduler.data?.jobs ?? [])
          .map((j) => (j.next_run_time ? new Date(j.next_run_time) : null))
          .filter((d): d is Date => d !== null && d.toDateString() === now.toDateString())
          .map(dayFraction);

  // Agents that ran recently come first, so the busy ones are above the fold.
  const ordered = [...agentList].sort((a, b) => {
    const ra = runsByAgent.get(a.id)?.[0]?.created_at ?? "";
    const rb = runsByAgent.get(b.id)?.[0]?.created_at ?? "";
    return rb.localeCompare(ra);
  });

  return (
    <RouteShell>
      <Fold
        headline={headline}
        lede={lede}
        figures={[
          { label: "Runs today", value: totals?.total_runs ?? 0 },
          { label: "Finished cleanly", value: worked === null ? "—" : `${worked}%` },
          { label: "Running now", value: running.length },
          {
            label: "Tokens",
            value: ((totals?.tokens_in_total ?? 0) + (totals?.tokens_out_total ?? 0)).toLocaleString(),
          },
        ]}
        actions={
          <>
            <Link href="/agents?new=1" className={styles.primary}>
              New agent
            </Link>
            <Link href="/library" className={styles.secondary}>
              Browse prebuilt
            </Link>
          </>
        }
      />

      <div className={styles.hud}>
        <DayTimeline
          marks={dayMarks}
          scheduled={scheduled}
          now={now}
          from={0}
          to={24}
          end={
            failed[0] ? (
              <>
                <span>Needs you: {nameOf(failed[0])} failed at {clock(failed[0].created_at)}</span>
                <Link href={`/runs?run=${failed[0].id}`} className={`${styles.primary} ${styles.small}`}>
                  Open
                </Link>
              </>
            ) : (
              <span>
                {dayMarks.length} {dayMarks.length === 1 ? "run" : "runs"} today
              </span>
            )
          }
        />
      </div>

      <Band
        title="Agents"
        meta={
          <>
            <span>{agentList.length} on this computer</span>
            <Link href="/agents">All agents</Link>
          </>
        }
      >
        {agents.isPending ? (
          <p className={styles.empty}>Loading agents…</p>
        ) : agentList.length === 0 ? (
          <p className={styles.empty}>
            No agents yet. <Link href="/library">Install a prebuilt one</Link> or{" "}
            <Link href="/agents?new=1">write your own</Link>.
          </p>
        ) : (
          <AgentInstrumentGrid>
            {ordered.slice(0, 6).map((a) => (
              <AgentInstrument
                key={a.id}
                agent={a}
                runs={runsByAgent.get(a.id) ?? []}
                now={now}
                href={`/agents?agent=${a.id}`}
              />
            ))}
          </AgentInstrumentGrid>
        )}
      </Band>

      {failed.length > 0 ? (
        <Band title="Needs you" meta={`${failed.length} failed in the last day`}>
          <ul className={styles.needs}>
            {failed.slice(0, 5).map((r) => (
              <li key={r.id} className={styles.need}>
                <span className={styles.needTime}>{clock(r.created_at)}</span>
                <span>
                  <span className={styles.needTitle}>{nameOf(r)} failed</span>
                  <span className={styles.needError}>{r.error ?? "No error message was recorded."}</span>
                </span>
                <Link href={`/runs?run=${r.id}`} className={`${styles.secondary} ${styles.small}`}>
                  Open run
                </Link>
              </li>
            ))}
          </ul>
        </Band>
      ) : null}

      <NextSteps agents={agentList} workflows={workflows.data?.length ?? 0} triggers={triggers.data?.length ?? 0} />

      <BandRow>
        <Band title="Live log" meta={`${runList.length} in ${HOURS}h`}>
          {runList.length === 0 ? (
            <p className={styles.empty}>
              Nothing has run in the last day. Runs show up here the moment they start, whether you started them or a
              schedule did.
            </p>
          ) : (
            <Tape tailKey={runList[0]?.id}>
              {runList.slice(0, 40).map((run) => (
                <TapeRow
                  key={run.id}
                  time={clock(run.created_at)}
                  phase={<StatusChip status={runStatus(run.status)} />}
                  figure={run.trigger_type}
                  tone={run.status === "failed" ? "danger" : "default"}
                >
                  {nameOf(run)}
                  {run.error ? ` · ${run.error}` : ""}
                </TapeRow>
              ))}
            </Tape>
          )}
        </Band>

        <Band title="This computer">
          <div className={styles.facts}>
            <Readout label="Local engine">
              {health.isError ? "not answering" : health.isPending ? "connecting…" : "running"}
            </Readout>
            <Readout label="Scheduler">
              {scheduler.data?.running === true
                ? `${scheduler.data.jobs.length} ${scheduler.data.jobs.length === 1 ? "job" : "jobs"} armed`
                : "stopped"}
            </Readout>
            <Readout label="Agents">{agentList.length}</Readout>
            <Readout label="Workflows">{workflows.data?.length ?? 0}</Readout>
            <Readout label="Failed today">{failed.length}</Readout>
          </div>
        </Band>
      </BandRow>

    </RouteShell>
  );
}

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
    { label: "Install a prebuilt agent", done: agents.some((a) => a.template_id !== null), href: "/library" },
    { label: "Write one of your own", done: agents.some((a) => a.template_id === null), href: "/agents?new=1" },
    { label: "Chain agents into a workflow", done: workflows > 0, href: "/workflows" },
    { label: "Put it on a schedule", done: triggers > 0, href: "/schedules" },
  ];
  const remaining = steps.filter((s) => !s.done).length;
  if (remaining === 0) return null;
  return (
    <Band title="Getting set up" meta={`${steps.length - remaining} of ${steps.length} done`}>
      <div className={styles.steps}>
        {steps.map((s) => (
          <Link key={s.label} href={s.href} className={styles.step} data-done={s.done ? "true" : undefined}>
            <span className={styles.stepMark} aria-hidden="true">
              {s.done ? (
                <svg width="10" height="10" viewBox="0 0 10 10">
                  <path d="M1.5 5.2 4 7.6 8.6 2.4" fill="none" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              ) : null}
            </span>
            <span>
              {s.label}
              {s.done ? <span className="sr-only"> (done)</span> : null}
            </span>
          </Link>
        ))}
      </div>
    </Band>
  );
}
