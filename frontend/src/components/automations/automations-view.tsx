"use client";

import * as React from "react";
import Link from "next/link";


import { DataTable, type Column } from "@/components/panel/data-table";
import { Meter } from "@/components/panel/meter";
import { Pane, PaneSection } from "@/components/panel/pane";
import { Readout, ReadoutGroup } from "@/components/panel/readout";
import { Band, BandRow, RouteShell } from "@/components/panel/route";
import { Fold } from "@/components/panel/fold";



import { type Status } from "@/components/runs/run-status";
import { TapeRow } from "@/components/panel/tape";
import { clockTime, relativeTime } from "@/components/runs/run-status";
import {
  useRuns,
  useSchedulerStatus,
  useTriggers,
  useWorkflows,
} from "@/lib/api/hooks";
import type { RunRead, SchedulerStatus, TriggerRead } from "@/lib/api/types";


/**
 * What starts a run.
 *
 * The page is read-only — triggers are created and edited from the dev
 * dashboard at localhost:8000 — so the design problem is entirely "when will
 * this next fire", which the card list could not answer at all. APScheduler
 * registers each cron job under the trigger's own id, so the strip and the
 * next column below it are the scheduler's real answer, not a re-derivation
 * of the cron expression on the client.
 */

const WINDOW_HOURS = 24;

function nextFireMap(
  scheduler: SchedulerStatus | undefined,
): Map<string, number> {
  const out = new Map<string, number>();
  for (const job of scheduler?.jobs ?? []) {
    if (job.next_run_time === null) continue;
    const t = new Date(job.next_run_time).getTime();
    if (Number.isFinite(t)) out.set(job.id, t);
  }
  return out;
}

function triggerStatus(t: TriggerRead, hasJob: boolean): Status {
  if (!t.enabled) return "idle";
  // An enabled cron trigger with no registered job is armed on paper and dead
  // in practice — usually a bad expression the scheduler refused at load.
  if (t.type === "cron" && !hasJob) return "failed";
  return "queued";
}

/**
 * The next 24 hours, one tick per scheduled fire. Ticks only — no labels on
 * the marks themselves, because two jobs eight minutes apart would overlap
 * their own labels and the table underneath already carries the times.
 */
function Timeline({
  fires,
  now,
}: {
  fires: ReadonlyArray<{ id: string; at: number; name: string }>;
  now: number;
}): React.ReactElement {
  const span = WINDOW_HOURS * 3600 * 1000;
  const hours = [0, 6, 12, 18, 24];

  return (
    <div>
      {/*
        Ambient scan across the window. It carries no reading — the ticks do
        that — but a schedule strip with nothing moving on it reads as a
        screenshot of a schedule rather than as a live one.
      */}
      <div
        aria-hidden
      >
        <div />
      </div>
      <div>
        {hours.map((h) => (
          <span
            key={h}
            aria-hidden
            style={{ left: `${(h / WINDOW_HOURS) * 100}%` }}
          />
        ))}
        {fires.map((f) => {
          const offset = (f.at - now) / span;
          if (offset < 0 || offset > 1) return null;
          return (
            <span
              key={f.id}
              title={`${f.name} · ${clockTime(new Date(f.at).toISOString())}`}
              style={{ left: `${offset * 100}%` }}
            />
          );
        })}
      </div>
      <div>
        {hours.map((h) => (
          <span
            key={h}
            style={
              h === 0 || h === WINDOW_HOURS
                ? undefined
                : { left: `${(h / WINDOW_HOURS) * 100}%` }
            }
          >
            {h === 0 ? "now" : `+${h}h`}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Every trigger at once, as a permanent band rather than a zero-selection
 * placeholder. The upcoming list is the useful half: it answers "what is about
 * to happen" without the operator having to click each row and read its
 * next-fire readout, and that question stays worth answering while a trigger
 * is selected.
 */
function ScheduleSummary({
  triggers,
  nextFire,
  workflowName,
  runs,
}: {
  triggers: readonly TriggerRead[];
  nextFire: Map<string, number>;
  workflowName: (id: string) => string;
  runs: readonly RunRead[];
}): React.ReactElement {
  const enabled = triggers.filter((t) => t.enabled);

  const upcoming = enabled
    .map((t) => [t, nextFire.get(t.id)] as const)
    .filter((pair): pair is readonly [TriggerRead, number] =>
      pair[1] !== undefined,
    )
    .sort((a, b) => a[1] - b[1])
    .slice(0, 8);

  const perWorkflow = new Map<string, number>();
  for (const t of triggers) {
    perWorkflow.set(
      t.workflow_id,
      (perWorkflow.get(t.workflow_id) ?? 0) + 1,
    );
  }
  const armed = [...perWorkflow.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const armedMax = armed[0]?.[1] ?? 0;

  const triggered = runs.filter((r) => r.trigger_type !== "manual").slice(0, 8);

  return (
    <div>
      <div>
      <PaneSection label="next to fire" meta={`${upcoming.length} queued`}>
        {upcoming.length === 0 ? (
          <p>
            nothing scheduled
          </p>
        ) : (
          <div>
            {upcoming.map(([t, at]) => (
              <TapeRow
                key={t.id}
                time={clockTime(new Date(at).toISOString())}
                phase={t.type}
                figure={workflowName(t.workflow_id)}
              >
                {t.name}
              </TapeRow>
            ))}
          </div>
        )}
      </PaneSection>

      <PaneSection label="triggers per workflow" meta={`${perWorkflow.size} bound`}>
        {armed.length === 0 ? (
          <p>
            no workflow is triggered
          </p>
        ) : (
          armed.map(([id, n]) => (
            <Meter key={id} label={workflowName(id)} value={n} max={armedMax} />
          ))
        )}
      </PaneSection>

      <PaneSection label="fired · 24h" meta={`${triggered.length} runs`}>
        {triggered.length === 0 ? (
          <p>
            nothing has fired today
          </p>
        ) : (
          <div>
            {triggered.map((r) => (
              <TapeRow
                key={r.id}
                time={clockTime(r.created_at)}
                phase={r.trigger_type}
              >
                {workflowName(r.target_id)}
              </TapeRow>
            ))}
          </div>
        )}
      </PaneSection>
      </div>
      
    </div>
  );
}

function Detail({
  trigger,
  workflowName,
  nextAt,
  runs,
}: {
  trigger: TriggerRead | null;
  workflowName: (id: string) => string;
  nextAt: number | undefined;
  runs: readonly RunRead[];
}): React.ReactElement {
  if (trigger === null) {
    return (
      <Pane title="trigger" meta="none">
        <p>
          nothing is armed — create a trigger from the dev dashboard at
          localhost:8000
        </p>
      </Pane>
    );
  }

  const fired = runs
    .filter(
      (r) => r.target_id === trigger.workflow_id && r.trigger_type === trigger.type,
    )
    .slice(0, 8);

  const inputs = trigger.config.inputs;

  return (
    <Pane
      title={
        <span>
          <span>{triggerStatus(trigger, nextAt !== undefined)}</span>
          <span>
            {trigger.name}
          </span>
        </span>
      }
      meta={trigger.enabled ? "enabled" : "disabled"}
    >
      <div>
        <ReadoutGroup>
          <Readout label="id">{trigger.id}</Readout>
          <Readout label="type">{trigger.type}</Readout>
          <Readout label="workflow">
            {workflowName(trigger.workflow_id)}
          </Readout>
          {trigger.type === "cron" ? (
            <>
              <Readout label="expression">
                {trigger.config.expression ?? "—"}
              </Readout>
              <Readout label="timezone">
                {trigger.config.timezone ?? "UTC"}
              </Readout>
              <Readout label="next fire">
                {nextAt === undefined
                  ? "not scheduled"
                  : clockTime(new Date(nextAt).toISOString())}
              </Readout>
            </>
          ) : (
            <Readout label="token">{trigger.webhook_token ?? "—"}</Readout>
          )}
          <Readout label="last fired">
            {trigger.last_fired_at === null
              ? "never"
              : relativeTime(trigger.last_fired_at)}
          </Readout>
        </ReadoutGroup>

        {trigger.type === "webhook" && trigger.webhook_token !== null ? (
          <PaneSection label="endpoint">
            <pre>
              {`POST /api/v1/triggers/webhook/${trigger.webhook_token}`}
            </pre>
          </PaneSection>
        ) : null}

        <PaneSection label="recent fires" meta={`${fired.length} shown`}>
          {fired.length === 0 ? (
            <p>
              nothing in the last 24 hours
            </p>
          ) : (
            <div>
              {fired.map((r) => (
                <TapeRow
                  key={r.id}
                  time={clockTime(r.created_at)}
                  phase={r.status}
                >
                  {workflowName(r.target_id)}
                </TapeRow>
              ))}
            </div>
          )}
        </PaneSection>

        {inputs !== undefined && Object.keys(inputs).length > 0 ? (
          <PaneSection label="inputs">
            <pre>
              {JSON.stringify(inputs, null, 2)}
            </pre>
          </PaneSection>
        ) : null}
      </div>
    </Pane>
  );
}

export function AutomationsView(): React.ReactElement {
  const triggers = useTriggers();
  const workflows = useWorkflows();
  const scheduler = useSchedulerStatus();
  const runs = useRuns({ type: "workflow", limit: 200 });
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  // One clock read per render pass, shared by the strip and every relative
  // time in the table, so nothing in the view disagrees with anything else.
  const now = Date.now();

  const nextFire = React.useMemo(
    () => nextFireMap(scheduler.data),
    [scheduler.data],
  );

  const workflowName = React.useCallback(
    (id: string): string =>
      workflows.data?.find((w) => w.id === id)?.name ?? `${id.slice(0, 8)}…`,
    [workflows.data],
  );

  const rows = triggers.data ?? [];
  // Falls back to the first trigger. Arriving here always has a subject worth
  // describing, and an unselected right pane was a placeholder over nothing.
  const selected = rows.find((t) => t.id === selectedId) ?? rows[0] ?? null;

  const fires = rows
    .map((t) => {
      const at = nextFire.get(t.id);
      return at === undefined ? null : { id: t.id, at, name: t.name };
    })
    .filter((f): f is { id: string; at: number; name: string } => f !== null);

  const columns: ReadonlyArray<Column<TriggerRead>> = [
    {
      key: "mark",
      header: "",
      width: "20px",
      render: (t) => (
        <span>{triggerStatus(t, nextFire.has(t.id))}</span>
      ),
    },
    {
      key: "name",
      header: "trigger",
      width: "26%",
      render: (t) => <span>{t.name}</span>,
    },
    {
      key: "type",
      header: "type",
      width: "72px",
      render: (t) => <span>{t.type}</span>,
    },
    {
      key: "workflow",
      header: "workflow",
      render: (t) => (
        <span>{workflowName(t.workflow_id)}</span>
      ),
    },
    {
      key: "schedule",
      header: "schedule",
      width: "110px",
      render: (t) => (
        <span>
          {t.type === "cron" ? (t.config.expression ?? "—") : "on request"}
        </span>
      ),
    },
    {
      key: "next",
      header: "next",
      width: "72px",
      align: "right",
      numeric: true,
      render: (t) => {
        const at = nextFire.get(t.id);
        return (
          <span
          >
            {at === undefined ? "—" : clockTime(new Date(at).toISOString())}
          </span>
        );
      },
    },
    {
      key: "last",
      header: "last",
      width: "64px",
      align: "right",
      numeric: true,
      render: (t) => (
        <span>
          {t.last_fired_at === null ? "—" : relativeTime(t.last_fired_at)}
        </span>
      ),
    },
  ];

  const list = (
    <Pane
      title="triggers"
      meta={
        <>
          <span>{rows.filter((t) => t.enabled).length} armed</span>
          <span>
            <span>{scheduler.data?.running === true ? "running" : "idle"}</span>
            sched {scheduler.data?.running === true ? "running" : "stopped"}
          </span>
        </>
      }
    >
        {triggers.isError ? (
          <p>
            failed to load triggers: {triggers.error.message}
          </p>
        ) : (
          <DataTable
            label="Triggers"
            columns={columns}
            rows={rows}
            rowKey={(t) => t.id}
            selectedKey={selected?.id ?? null}
            onSelect={(t) => setSelectedId(t.id)}
            empty={triggers.isPending ? "loading" : "no triggers"}
          />
        )}
    </Pane>
  );

  const enabledCount = rows.filter((t) => t.enabled).length;
  const cronCount = rows.filter((t) => t.type === "cron").length;
  const unscheduled = rows.filter(
    (t) => t.enabled && t.type === "cron" && !nextFire.has(t.id),
  ).length;

  const triggeredRuns = (runs.data ?? []).filter(
    (r) => r.trigger_type !== "manual",
  );
  const soonest = fires.length === 0 ? null : Math.min(...fires.map((f) => f.at));

  /* A sentence about what this install automates, not the route's own name. */
  const headline =
    rows.length === 0
      ? "Nothing is automated yet"
      : enabledCount === 0
        ? `${rows.length} ${rows.length === 1 ? "trigger" : "triggers"}, none armed`
        : soonest === null
          ? `${enabledCount} armed, nothing due`
          : `Next fire at ${clockTime(new Date(soonest).toISOString())}`;

  const lede =
    rows.length === 0
      ? "A trigger is what starts a run without anyone clicking — a cron schedule or a webhook endpoint. Build a workflow first, then put it on one."
      : `${cronCount} cron, ${rows.length - cronCount} webhook. ${triggeredRuns.length} runs started themselves in the last ${WINDOW_HOURS} hours${unscheduled === 0 ? "" : `, and ${unscheduled} armed cron ${unscheduled === 1 ? "trigger has" : "triggers have"} no next fire`}.`;

  return (
    <RouteShell>
      <Fold
        headline={headline}
        lede={lede}
        figures={[
          { label: "armed", value: `${enabledCount}/${rows.length}` },
          { label: "cron", value: <span>{cronCount}</span> },
          { label: `fired · ${WINDOW_HOURS}h`, value: <span>{triggeredRuns.length}</span> },
          { label: "not scheduled", value: <span>{unscheduled}</span> },
        ]}
        actions={
          <Link href="/workflows">
            Workflows
          </Link>
        }
      >
        {/* A DIAL, not a grid. This is the day — hour 23 is adjacent to hour 0,
            and drawing it as a straight line would put a cliff at midnight that
            belongs to the drawing rather than to the schedule. */}
        
      </Fold>

      
      <Band
        title="next 24 hours"
        meta={`${fires.length} scheduled`}
      >
        <Timeline fires={fires} now={now} />
      </Band>

      <BandRow>
        <div>
          <Band
          >
            {list}
          </Band>
          <Band
            title="schedule"
            meta={`${rows.length} triggers`}
          >
            <ScheduleSummary
              triggers={rows}
              nextFire={nextFire}
              workflowName={workflowName}
              runs={runs.data ?? []}
            />
          </Band>
        </div>
        <Band
        >
          <Detail
            trigger={selected}
            workflowName={workflowName}
            nextAt={selected === null ? undefined : nextFire.get(selected.id)}
            runs={runs.data ?? []}
          />
        </Band>
      </BandRow>
      
    </RouteShell>
  );
}
