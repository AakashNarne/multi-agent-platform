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

import * as React from "react";

import { Band, BandRow, Fold, Meter, RouteShell, Tape, TapeRow } from "@/components/panel";
import type { Status } from "@/components/runs/run-status";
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
      <Fold
        headline={headline}
        lede={lede}
        figures={[
          { label: "runs / 24h", value: <span>{totals?.total_runs ?? 0}</span> },
          { label: "worked", value: worked === null ? "—" : `${worked}%` },
          { label: "tokens", value: <span>{tokens}</span> },
          { label: "in flight", value: <span>{running}</span> },
        ]}
        actions={
          <>
            <Link href="/agents">
              
              Build an agent
            </Link>
            <Link href="/library">
              
              Browse pre-built
            </Link>
          </>
        }
      >
        {/* A dial, not a line: 24 hours is a period that WRAPS, and a line
            draws the wrap as a cliff at midnight that is an artefact of the
            drawing rather than of the data. */}
        
      </Fold>

      
        <NextSteps
          agents={agentList}
          workflows={workflows.data?.length ?? 0}
          triggers={triggers.data?.length ?? 0}
        />
      

      
      <BandRow>
        <Band
          title="Live log"
          meta={`${runList.length} in ${HOURS}h`}
        >
          {runList.length === 0 ? (
            <Empty>
              Nothing has run in the last {HOURS} hours. Runs appear here the
              moment they start, whether you started them or a schedule did.
            </Empty>
          ) : (
            <Tape tailKey={runList[0]?.id}>
              {runList.slice(0, 40).map((run) => (
                <TapeRow
                  key={run.id}
                  time={clock(run.created_at)}
                  phase={
                    <span>{RUN_STATUS[run.status]}</span>
                  }
                  figure={run.trigger_type}
                >
                  {run.type} · {run.error ?? run.status}
                </TapeRow>
              ))}
            </Tape>
          )}
        </Band>

        <Band title="This computer">
          <dl>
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
      

      
      <BandRow>
        <Band title="How runs ended" meta={`${totals?.total_runs ?? 0} total`}>
          {settled === 0 && running === 0 ? (
            <Empty>No runs to summarise yet.</Empty>
          ) : (
            <div>
              <Meter
                label="completed"
                value={totals?.status.completed ?? 0}
                max={Math.max(1, totals?.total_runs ?? 1)}
              />
              <Meter
                label="failed"
                value={totals?.status.failed ?? 0}
                max={Math.max(1, totals?.total_runs ?? 1)}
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
      
    </RouteShell>
  );
}

/* ------------------------------------------------------------------ */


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
    },
    {
      label: "Write one of your own",
      done: agents.some((a) => a.template_id === null),
      href: "/agents",
    },
    {
      label: "Chain agents into a workflow",
      done: workflows > 0,
      href: "/workflows",
    },
    {
      label: "Put it on a schedule",
      done: triggers > 0,
      href: "/schedules",
    },
  ];

  const remaining = steps.filter((s) => !s.done);
  // Finished installs do not need a checklist of things they have already done.
  if (remaining.length === 0) return null;

  return (
    <Band
      title="What to do next"
      meta={`${steps.length - remaining.length} of ${steps.length} done`}
    >
      <ul>
        {steps.map((step) => (
          <li key={step.label}>
            <Link
              href={step.href}
            >
              <span
                aria-hidden
              >
                {step.done ? "✓" : ""}
              </span>
              <span
              >
                {step.label}
              </span>
              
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
        <div>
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
    <ul>
      {failed.map((run) => (
        <li key={run.id}>
          <div>
            <span>
              {agents.find((a) => a.id === run.target_id)?.name ?? run.type}
            </span>
            <span>
              {clock(run.created_at)}
            </span>
          </div>
          <p>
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
    <div>
      <dt>{label}</dt>
      <dd>
        <span>{status}</span>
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
    <div>
      
      <p>{children}</p>
    </div>
  );
}
