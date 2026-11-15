"use client";

import * as React from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { TriggerRead, TriggerType, WorkflowRead } from "@/lib/api/types";

import {
  DAY_NAMES,
  cronToWords,
  partsToCron,
  type Cadence,
  type CronParts,
} from "./cron-words";
import { useCreateTrigger, useDeleteTrigger, useUpdateTrigger } from "./trigger-api";
import { boundedInt, draftToConfig, initialDraft, type TriggerDraft } from "./trigger-draft";
import styles from "./trigger-form.module.css";

const CADENCES: ReadonlyArray<{ value: Cadence; label: string }> = [
  { value: "minutes", label: "Every few minutes" },
  { value: "hourly", label: "Every hour" },
  { value: "daily", label: "Every day" },
  { value: "weekdays", label: "Weekdays" },
  { value: "weekly", label: "Once a week" },
  { value: "custom", label: "Custom (cron expression)" },
];

/**
 * Create or edit a trigger, on the stone ground. The schedule is built from
 * plain choices and read back in words as you go; the cron expression is
 * shown under the reading for anyone who wants it, and "Custom" takes one
 * directly.
 */
export function TriggerForm({
  open,
  onOpenChange,
  trigger,
  workflows,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null to create a new one. */
  trigger: TriggerRead | null;
  workflows: readonly WorkflowRead[];
}): React.ReactElement {
  const editing = trigger !== null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className={styles.sheet}>
        <SheetHeader>
          <SheetTitle>{editing ? "Edit schedule" : "New schedule"}</SheetTitle>
          <SheetDescription>
            {editing
              ? "Changes apply from the next time it fires."
              : "Start a workflow on a timetable, or whenever another app calls a private URL."}
          </SheetDescription>
        </SheetHeader>

        {workflows.length === 0 && !editing ? (
          <div className={styles.blocked}>
            <p>A schedule starts a workflow, and there aren’t any workflows yet.</p>
            <Button asChild variant="default">
              <Link href="/workflows">Build a workflow first</Link>
            </Button>
          </div>
        ) : (
          // The sheet's content unmounts when it closes, and the key moves
          // with the trigger, so each opening starts from the trigger being
          // edited (or blank) with fresh request state — no reset effect.
          <TriggerFormBody
            key={trigger?.id ?? "new"}
            trigger={trigger}
            workflows={workflows}
            onOpenChange={onOpenChange}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function TriggerFormBody({
  trigger,
  workflows,
  onOpenChange,
}: {
  trigger: TriggerRead | null;
  workflows: readonly WorkflowRead[];
  onOpenChange: (open: boolean) => void;
}): React.ReactElement {
  const editing = trigger !== null;
  const create = useCreateTrigger();
  const update = useUpdateTrigger();
  const remove = useDeleteTrigger();

  const [draft, setDraft] = React.useState<TriggerDraft>(() =>
    initialDraft(trigger, workflows),
  );
  const [problem, setProblem] = React.useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const { name, workflowId, type, parts, timezone, inputs, enabled } = draft;
  const change = <K extends keyof TriggerDraft>(k: K, v: TriggerDraft[K]): void =>
    setDraft((d) => ({ ...d, [k]: v }));

  const expression = partsToCron(parts);
  const saving = create.isPending || update.isPending;
  const serverError = create.error ?? update.error ?? remove.error;

  const onSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    setProblem(null);
    const result = draftToConfig(draft, expression);
    if ("problem" in result) return setProblem(result.problem);
    const { config } = result;
    const done = { onSuccess: () => onOpenChange(false) };
    if (trigger !== null) {
      update.mutate({ id: trigger.id, patch: { name: name.trim(), enabled, config } }, done);
    } else {
      create.mutate({ workflow_id: workflowId, name: name.trim(), type, enabled, config }, done);
    }
  };

  const onDelete = (): void => {
    if (trigger === null) return;
    if (!confirmDelete) return setConfirmDelete(true);
    remove.mutate(trigger.id, { onSuccess: () => onOpenChange(false) });
  };

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <div className={styles.field}>
        <Label htmlFor="trigger-name">Name</Label>
        <input
          id="trigger-name"
          value={name}
          onChange={(e) => change("name", e.target.value)}
          placeholder="Morning research digest"
          maxLength={120}
          autoComplete="off"
        />
      </div>

      <div className={styles.field}>
        <Label htmlFor="trigger-workflow">Workflow to start</Label>
        <select
          id="trigger-workflow"
          value={workflowId}
          onChange={(e) => change("workflowId", e.target.value)}
          disabled={editing}
        >
          {workflows.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        {editing ? (
          <span className={styles.hint}>To start a different workflow, make a new schedule.</span>
        ) : null}
      </div>

      <TriggerTypeChoice type={type} disabled={editing} onChange={(v) => change("type", v)} />

      {type === "cron" ? (
        <ScheduleFields
          parts={parts}
          onPartsChange={(next) => setDraft((d) => ({ ...d, parts: next(d.parts) }))}
          expression={expression}
          timezone={timezone}
          onTimezoneChange={(tz) => change("timezone", tz)}
        />
      ) : (
        <p className={styles.note}>
          {editing
            ? "The private URL stays the same when you edit this."
            : "Once you save, the schedule list shows its private URL with a copy button."}
        </p>
      )}

      <details className={styles.advanced} open={inputs.trim() !== ""}>
        <summary>Input for the workflow (optional)</summary>
        <div className={styles.field}>
          <Label htmlFor="trigger-inputs">JSON object passed to the first step</Label>
          <textarea
            id="trigger-inputs"
            className={styles.mono}
            value={inputs}
            onChange={(e) => change("inputs", e.target.value)}
            placeholder={'{"topic": "AI news this week"}'}
            spellCheck={false}
            rows={4}
          />
        </div>
      </details>

      <label className={styles.enable} htmlFor="trigger-enabled">
        <Checkbox id="trigger-enabled" checked={enabled} onCheckedChange={(v) => change("enabled", v === true)} />
        <span>
          <span className={styles.optionTitle}>Turned on</span>
          <span className={styles.hint}>Turn it off to keep it without it firing.</span>
        </span>
      </label>

      <FormProblem problem={problem} serverError={serverError} />

      <SheetFooter className={styles.footer}>
        {editing ? (
          <DeleteButton deleting={remove.isPending} confirming={confirmDelete} onClick={onDelete} />
        ) : null}
        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button type="submit" variant="default" disabled={saving}>
          {saving ? "Saving…" : editing ? "Save changes" : "Create schedule"}
        </Button>
      </SheetFooter>
    </form>
  );
}

/** The timetable builder: cadence and its fields, the reading, the zone. */
function ScheduleFields({
  parts,
  onPartsChange,
  expression,
  timezone,
  onTimezoneChange,
}: {
  parts: CronParts;
  onPartsChange: (next: (prev: CronParts) => CronParts) => void;
  expression: string;
  timezone: string;
  onTimezoneChange: (timezone: string) => void;
}): React.ReactElement {
  const reading = cronToWords(expression);
  const set = <K extends keyof CronParts>(k: K, v: CronParts[K]): void =>
    onPartsChange((p) => ({ ...p, [k]: v }));
  const { cadence } = parts;

  return (
    <div className={styles.builder}>
      <div className={styles.row}>
        <div className={styles.field}>
          <Label htmlFor="trigger-cadence">Repeat</Label>
          <select
            id="trigger-cadence"
            value={cadence}
            onChange={(e) => set("cadence", e.target.value as Cadence)}
          >
            {CADENCES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {cadence === "minutes" ? (
          <div className={styles.field}>
            <Label htmlFor="trigger-every">Every how many minutes</Label>
            <input
              id="trigger-every"
              type="number"
              min={1}
              max={59}
              value={parts.everyMinutes}
              onChange={(e) => {
                const v = boundedInt(e.target.value, 1, 59);
                if (v !== null) set("everyMinutes", v);
              }}
            />
          </div>
        ) : null}
        {cadence === "hourly" ? (
          <div className={styles.field}>
            <Label htmlFor="trigger-minute">Minutes past the hour</Label>
            <input
              id="trigger-minute"
              type="number"
              min={0}
              max={59}
              value={parts.minute}
              onChange={(e) => {
                const v = boundedInt(e.target.value, 0, 59);
                if (v !== null) set("minute", v);
              }}
            />
          </div>
        ) : null}
        {cadence === "weekly" ? (
          <div className={styles.field}>
            <Label htmlFor="trigger-day">Day</Label>
            <select
              id="trigger-day"
              value={parts.weekday}
              onChange={(e) => set("weekday", Number(e.target.value))}
            >
              {DAY_NAMES.map((d, i) => (
                <option key={d} value={i}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {cadence === "daily" || cadence === "weekdays" || cadence === "weekly" ? (
          <div className={styles.field}>
            <Label htmlFor="trigger-time">At</Label>
            <input
              id="trigger-time"
              type="time"
              value={parts.time}
              onChange={(e) => set("time", e.target.value)}
            />
          </div>
        ) : null}
        {cadence === "custom" ? (
          <div className={styles.field}>
            <Label htmlFor="trigger-cron">Cron expression</Label>
            <input
              id="trigger-cron"
              className={styles.mono}
              value={parts.custom}
              onChange={(e) => set("custom", e.target.value)}
              placeholder="0 9 * * 1-5"
              spellCheck={false}
              autoComplete="off"
            />
          </div>
        ) : null}
      </div>

      <p className={styles.reading} aria-live="polite">
        <span className={styles.readingWords}>{reading ?? "Custom schedule"}</span>
        <code>{expression || "—"}</code>
      </p>

      <div className={styles.field}>
        <Label htmlFor="trigger-tz">Time zone</Label>
        <input
          id="trigger-tz"
          className={styles.mono}
          value={timezone}
          onChange={(e) => onTimezoneChange(e.target.value)}
          placeholder="Europe/London"
          spellCheck={false}
        />
      </div>
    </div>
  );
}

function TriggerTypeChoice({
  type,
  disabled,
  onChange,
}: {
  type: TriggerType;
  disabled: boolean;
  onChange: (type: TriggerType) => void;
}): React.ReactElement {
  return (
    <fieldset className={styles.choice} disabled={disabled}>
      <legend>How it starts</legend>
      <label className={styles.option} data-checked={type === "cron" ? "true" : undefined}>
        <input type="radio" name="trigger-type" checked={type === "cron"} onChange={() => onChange("cron")} />
        <span>
          <span className={styles.optionTitle}>On a timetable</span>
          <span className={styles.hint}>Every hour, every weekday at 9, and so on.</span>
        </span>
      </label>
      <label className={styles.option} data-checked={type === "webhook" ? "true" : undefined}>
        <input
          type="radio"
          name="trigger-type"
          checked={type === "webhook"}
          onChange={() => onChange("webhook")}
        />
        <span>
          <span className={styles.optionTitle}>When a URL is called</span>
          <span className={styles.hint}>You get a private link to call from another app.</span>
        </span>
      </label>
    </fieldset>
  );
}

/** The form's own validation message, or the server's. */
function FormProblem({
  problem,
  serverError,
}: {
  problem: string | null;
  serverError: Error | null;
}): React.ReactElement | null {
  if (problem === null && serverError === null) return null;
  return (
    <p className={styles.error} role="alert">
      {problem ??
        `Couldn’t save: ${serverError?.message ?? ""}. Check the fields above and try again.`}
    </p>
  );
}

/** Delete asks once, then deletes on the second press. */
function DeleteButton({
  deleting,
  confirming,
  onClick,
}: {
  deleting: boolean;
  confirming: boolean;
  onClick: () => void;
}): React.ReactElement {
  return (
    <Button
      type="button"
      variant="destructive"
      className={styles.delete}
      onClick={onClick}
      disabled={deleting}
    >
      {deleting ? "Deleting…" : confirming ? "Yes, delete it" : "Delete"}
    </Button>
  );
}
