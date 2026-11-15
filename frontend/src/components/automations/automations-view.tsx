"use client";

import * as React from "react";
import Link from "next/link";

import { Band, BandRow, RouteShell } from "@/components/panel/route";
import { Fold, FoldAction } from "@/components/panel/fold";
import { Tape, TapeRow } from "@/components/panel/tape";
import { DayTimeline } from "@/components/instrument/day-timeline";
import { todaysMarks } from "@/components/instrument/run-marks";
import { StatusChip } from "@/components/instrument/status-chip";
import { dayFraction, useNow } from "@/components/instrument/use-now";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { runStatus } from "@/components/runs/run-status";
import { useRuns, useSchedulerStatus, useTriggers, useWorkflows } from "@/lib/api/hooks";
import type { RunRead, SchedulerStatus, TriggerRead } from "@/lib/api/types";
import { apiBase } from "@/lib/tauri/api-url";

import { cronToWords } from "./cron-words";
import { TriggerForm } from "./trigger-form";
import { useFireTrigger, useUpdateTrigger } from "./trigger-api";
import styles from "./automations-view.module.css";

/**
 * Schedules: what starts a run without anyone clicking. Every trigger reads
 * in plain English first ("Weekdays at 09:00"), with the cron expression
 * beside it for whoever wants it. The next fire comes from the scheduler
 * itself (APScheduler registers each job under the trigger's id), not from
 * re-deriving the expression in the browser.
 */

function nextFireMap(scheduler: SchedulerStatus | undefined): Map<string, number> {
  const out = new Map<string, number>();
  for (const job of scheduler?.jobs ?? []) {
    if (job.next_run_time === null) continue;
    const t = new Date(job.next_run_time).getTime();
    if (Number.isFinite(t)) out.set(job.id, t);
  }
  return out;
}

function hhmm(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

function when(ms: number): string {
  const d = new Date(ms);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  if (d.toDateString() === today.toDateString()) return hhmm(ms);
  if (d.toDateString() === tomorrow.toDateString()) return `Tomorrow ${hhmm(ms)}`;
  return `${d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })} ${hhmm(ms)}`;
}

function dayWord(ms: number): string {
  const d = new Date(ms);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  if (d.toDateString() === today.toDateString()) return "today";
  if (d.toDateString() === tomorrow.toDateString()) return "tomorrow";
  return `on ${d.toLocaleDateString([], { weekday: "long" })}`;
}

function ago(iso: string | null): string {
  if (iso === null) return "Never";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 90) return `${Math.round(s)}s ago`;
  const m = s / 60;
  if (m < 90) return `${Math.round(m)}m ago`;
  const h = m / 60;
  if (h < 36) return `${Math.round(h)}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

function webhookUrl(token: string): string {
  return `${apiBase()}/api/v1/triggers/webhook/${token}`;
}

export function AutomationsView(): React.ReactElement {
  const triggers = useTriggers();
  const workflows = useWorkflows();
  const scheduler = useSchedulerStatus();
  const runs = useRuns({ hours: 24, limit: 200 });
  const now = useNow();

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<TriggerRead | null>(null);

  const nextFire = React.useMemo(() => nextFireMap(scheduler.data), [scheduler.data]);
  const rows = React.useMemo(
    () => [...(triggers.data ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [triggers.data],
  );
  const workflowList = workflows.data ?? [];
  const workflowName = (id: string): string =>
    workflowList.find((w) => w.id === id)?.name ?? (workflows.isPending ? "Workflow" : "Deleted workflow");

  const automatic = (runs.data ?? []).filter((r) => r.trigger_type !== "manual");
  const enabled = rows.filter((t) => t.enabled);
  const broken = enabled.filter((t) => t.type === "cron" && !nextFire.has(t.id));
  const upcoming = enabled
    .map((t) => ({ t, at: nextFire.get(t.id) }))
    .filter((x): x is { t: TriggerRead; at: number } => x.at !== undefined)
    .sort((a, b) => a.at - b.at);
  const soonest = upcoming[0];

  const openNew = (): void => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (t: TriggerRead): void => {
    setEditing(t);
    setFormOpen(true);
  };

  const headline = triggers.isError
    ? "Schedules aren’t loading"
    : triggers.isPending
      ? "Reading your schedules"
      : rows.length === 0
        ? "Nothing runs on its own yet"
        : enabled.length === 0
          ? `${rows.length} ${rows.length === 1 ? "schedule" : "schedules"}, all turned off`
          : soonest !== undefined
            ? `The next one runs ${dayWord(soonest.at)} at ${hhmm(soonest.at)}`
            : `${enabled.length} on, waiting to be called`;

  const lede = triggers.isError
    ? "The local engine didn’t answer. Check that it’s running; this page reconnects on its own."
    : rows.length === 0
      ? "A schedule starts a workflow for you, on a timetable or when another app calls a private URL."
      : `${enabled.length} of ${rows.length} turned on. ${automatic.length} ${automatic.length === 1 ? "run" : "runs"} started on their own in the last day${
          broken.length > 0 ? `, and ${broken.length} ${broken.length === 1 ? "schedule isn’t" : "schedules aren’t"} armed. Open it and check the timetable.` : "."
        }`;

  const dayMarks = now === null ? [] : todaysMarks(automatic, now);
  const scheduledToday =
    now === null
      ? []
      : upcoming.filter((u) => new Date(u.at).toDateString() === now.toDateString()).map((u) => dayFraction(new Date(u.at)));

  let list: React.ReactNode;
  if (triggers.isError) {
    list = (
      <div className={styles.state} role="alert">
        <p>
          Couldn’t load schedules: {triggers.error.message}. Check that the local engine is running,
          then try again.
        </p>
        <Button size="sm" onClick={() => void triggers.refetch()}>
          Try again
        </Button>
      </div>
    );
  } else if (triggers.isPending) {
    list = (
      <div className={styles.skeletons} aria-label="Loading schedules">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className={styles.skeletonRow} />
        ))}
      </div>
    );
  } else if (rows.length === 0) {
    list = (
      <div className={styles.empty}>
        <EmptyMark />
        <div className={styles.emptyText}>
          <p>
            No schedules yet.{" "}
            {workflowList.length === 0
              ? "A schedule starts a workflow, so build one first, then put it on a timetable here."
              : "Pick a workflow and a timetable, like weekdays at 9, and it will run without you."}
          </p>
          <div className={styles.emptyActions}>
            {workflowList.length === 0 ? (
              <Button asChild variant="default" size="sm">
                <Link href="/workflows">Build a workflow</Link>
              </Button>
            ) : (
              <Button variant="default" size="sm" onClick={openNew}>
                New schedule
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  } else {
    list = (
      <ul className={styles.list} aria-label="Schedules">
        {rows.map((t) => (
          <TriggerRow
            key={t.id}
            trigger={t}
            workflow={workflowName(t.workflow_id)}
            nextAt={nextFire.get(t.id)}
            onEdit={() => openEdit(t)}
          />
        ))}
      </ul>
    );
  }

  return (
    <RouteShell>
      <Fold
        headline={headline}
        lede={lede}
        figures={[
          { label: "Turned on", value: `${enabled.length} of ${rows.length}` },
          { label: "Next", value: soonest === undefined ? "—" : <span className={styles.figureMono}>{hhmm(soonest.at)}</span> },
          { label: "Ran on their own, 24h", value: automatic.length },
          { label: "Scheduler", value: scheduler.data?.running === true ? "On" : scheduler.isPending ? "—" : "Off" },
        ]}
        actions={<FoldAction onClick={openNew}>New schedule</FoldAction>}
      />

      <DayTimeline
        marks={dayMarks}
        scheduled={scheduledToday}
        now={now}
        from={0}
        to={24}
        label="Today’s automatic runs and upcoming fires"
        end={
          <span>
            {scheduledToday.length === 0
              ? "Nothing else due today"
              : `${scheduledToday.length} more due today`}
          </span>
        }
      />

      <Band title="Schedules" meta={rows.length === 0 ? undefined : `${rows.length} in total`}>
        {list}
      </Band>

      <BandRow>
        <Band title="Coming up" meta={upcoming.length === 0 ? undefined : `${upcoming.length} armed`}>
          {upcoming.length === 0 ? (
            <p className={styles.quiet}>
              {rows.length === 0
                ? "Upcoming fires show here once you add a schedule."
                : "Nothing is due. Webhook schedules wait until their URL is called."}
            </p>
          ) : (
            <Tape>
              {upcoming.slice(0, 12).map(({ t, at }) => (
                <TapeRow key={t.id} time={hhmm(at)} phase="due" tone="accent" figure={workflowName(t.workflow_id)}>
                  {t.name}
                </TapeRow>
              ))}
            </Tape>
          )}
        </Band>
        <Band title="Started on their own" meta="last 24 hours">
          {automatic.length === 0 ? (
            <p className={styles.quiet}>Nothing has started on its own in the last day.</p>
          ) : (
            <Tape>
              {automatic.slice(0, 20).map((r) => (
                <AutoRunRow key={r.id} run={r} name={workflowName(r.target_id)} />
              ))}
            </Tape>
          )}
        </Band>
      </BandRow>

      <TriggerForm
        open={formOpen}
        onOpenChange={setFormOpen}
        trigger={editing}
        workflows={workflowList}
      />
    </RouteShell>
  );
}

function AutoRunRow({ run, name }: { run: RunRead; name: string }): React.ReactElement {
  return (
    <TapeRow
      time={hhmm(new Date(run.created_at).getTime())}
      phase={<StatusChip status={runStatus(run.status)} />}
      tone={run.status === "failed" ? "danger" : "default"}
      figure={run.trigger_type === "cron" ? "timetable" : "webhook"}
    >
      <Link href={`/runs?run=${run.id}`}>{name}</Link>
    </TapeRow>
  );
}

function TriggerRow({
  trigger: t,
  workflow,
  nextAt,
  onEdit,
}: {
  trigger: TriggerRead;
  workflow: string;
  nextAt: number | undefined;
  onEdit: () => void;
}): React.ReactElement {
  const update = useUpdateTrigger();
  const fire = useFireTrigger();
  const expression = t.config.expression ?? "";
  const reading = t.type === "cron" ? (cronToWords(expression) ?? "Custom schedule") : "When its URL is called";
  const armed = t.type === "webhook" || nextAt !== undefined;
  const enabled = update.isPending && update.variables?.patch.enabled !== undefined ? update.variables.patch.enabled : t.enabled;

  return (
    <li className={styles.row} data-off={enabled ? undefined : "true"}>
      <Switch
        checked={enabled}
        disabled={update.isPending}
        label={`${t.name}: ${enabled ? "on" : "off"}`}
        onChange={(v) => update.mutate({ id: t.id, patch: { enabled: v } })}
      />

      <div className={styles.what}>
        <div className={styles.nameLine}>
          <span className={styles.name} title={t.name}>
            {t.name}
          </span>
          {!enabled ? (
            <StatusChip status="idle">Off</StatusChip>
          ) : !armed ? (
            <StatusChip status="failed">Not armed</StatusChip>
          ) : t.type === "cron" ? (
            <StatusChip status="queued">Scheduled</StatusChip>
          ) : (
            <StatusChip status="ok">Listening</StatusChip>
          )}
        </div>
        <div className={styles.reading}>
          <span>{reading}</span>
          {t.type === "cron" ? (
            <code className={styles.code}>
              {expression}
              {t.config.timezone ? ` · ${t.config.timezone}` : ""}
            </code>
          ) : null}
        </div>
        <span className={styles.workflow}>
          Starts <span className={styles.workflowName}>{workflow}</span>
        </span>
        {t.type === "webhook" && t.webhook_token !== null ? <WebhookUrl token={t.webhook_token} /> : null}
        {update.isError || fire.isError ? (
          <span className={styles.rowError} role="alert">
            {update.isError
              ? `Couldn’t switch it ${t.enabled ? "off" : "on"}: ${update.error.message}. Try again.`
              : `Couldn’t start it: ${fire.error?.message ?? ""}. Check the workflow still exists.`}
          </span>
        ) : null}
        {fire.isSuccess ? (
          <span className={styles.rowNote}>
            Started. <Link href={`/runs?run=${fire.data.run_id}`}>Watch the run</Link>
          </span>
        ) : null}
      </div>

      <dl className={styles.times}>
        <div>
          <dt>Next</dt>
          <dd>{!enabled ? "—" : nextAt !== undefined ? when(nextAt) : t.type === "webhook" ? "On call" : "—"}</dd>
        </div>
        <div>
          <dt>Last</dt>
          <dd>{ago(t.last_fired_at)}</dd>
        </div>
      </dl>

      <div className={styles.actions}>
        <Button size="sm" variant="ghost" onClick={() => fire.mutate(t.id)} disabled={fire.isPending}>
          {fire.isPending ? "Starting…" : "Run now"}
        </Button>
        <Button size="sm" onClick={onEdit} aria-label={`Edit ${t.name}`}>
          Edit
        </Button>
      </div>
    </li>
  );
}

function WebhookUrl({ token }: { token: string }): React.ReactElement {
  const url = webhookUrl(token);
  const [copied, setCopied] = React.useState<"yes" | "failed" | null>(null);
  React.useEffect(() => {
    if (copied === null) return;
    const t = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const copy = (): void => {
    navigator.clipboard.writeText(url).then(
      () => setCopied("yes"),
      () => setCopied("failed"),
    );
  };

  return (
    <div className={styles.url}>
      <code className={styles.urlText} title={url}>
        POST {url}
      </code>
      <Button size="sm" variant="ghost" onClick={copy} aria-label="Copy webhook URL">
        {copied === "yes" ? (
          <>
            <svg width="12" height="12" viewBox="0 0 10 10" aria-hidden="true">
              <path d="M1.5 5.2 4 7.6 8.6 2.4" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
            Copied
          </>
        ) : copied === "failed" ? (
          "Select and copy it"
        ) : (
          <>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <rect x="3.5" y="3.5" width="7" height="7" rx="1" fill="none" stroke="currentColor" />
              <path d="M8.5 1.5h-6a1 1 0 0 0-1 1v6" fill="none" stroke="currentColor" />
            </svg>
            Copy URL
          </>
        )}
      </Button>
    </div>
  );
}

function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}): React.ReactElement {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={styles.switch}
      onClick={() => onChange(!checked)}
    >
      <span className={styles.knob} aria-hidden="true" />
    </button>
  );
}

/** A dashed, empty dial: the shape a schedule will fill. */
function EmptyMark(): React.ReactElement {
  return (
    <svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true" className={styles.emptyMark}>
      <circle cx="44" cy="44" r="38" fill="none" strokeDasharray="3 4" />
      {Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
        const r0 = i % 6 === 0 ? 28 : 31;
        return (
          <line
            key={i}
            x1={44 + r0 * Math.cos(a)}
            y1={44 + r0 * Math.sin(a)}
            x2={44 + 34 * Math.cos(a)}
            y2={44 + 34 * Math.sin(a)}
          />
        );
      })}
      <line x1="44" y1="44" x2="44" y2="20" className={styles.emptyHand} />
      <circle cx="44" cy="44" r="2.5" className={styles.emptyHub} />
    </svg>
  );
}
