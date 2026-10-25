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
  DEFAULT_PARTS,
  cronToParts,
  cronToWords,
  partsToCron,
  type Cadence,
  type CronParts,
} from "./cron-words";
import { useCreateTrigger, useDeleteTrigger, useUpdateTrigger } from "./trigger-api";
import styles from "./trigger-form.module.css";

const CADENCES: ReadonlyArray<{ value: Cadence; label: string }> = [
  { value: "minutes", label: "Every few minutes" },
  { value: "hourly", label: "Every hour" },
  { value: "daily", label: "Every day" },
  { value: "weekdays", label: "Weekdays" },
  { value: "weekly", label: "Once a week" },
  { value: "custom", label: "Custom (cron expression)" },
];

function localZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

/** A whole number from a number input, clamped to [min, max]; null when the
 *  field is empty or not a number, so a half-typed value never reaches cron. */
function boundedInt(raw: string, min: number, max: number): number | null {
  if (raw.trim() === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, Math.round(n)));
}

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
  const create = useCreateTrigger();
  const update = useUpdateTrigger();
  const remove = useDeleteTrigger();

  const [name, setName] = React.useState("");
  const [workflowId, setWorkflowId] = React.useState("");
  const [type, setType] = React.useState<TriggerType>("cron");
  const [parts, setParts] = React.useState<CronParts>(DEFAULT_PARTS);
  const [timezone, setTimezone] = React.useState("UTC");
  const [inputs, setInputs] = React.useState("");
  const [enabled, setEnabled] = React.useState(true);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  // Reset the form each time it opens, from the trigger being edited or blank.
  React.useEffect(() => {
    if (!open) return;
    setProblem(null);
    setConfirmDelete(false);
    create.reset();
    update.reset();
    remove.reset();
    if (trigger !== null) {
      setName(trigger.name);
      setWorkflowId(trigger.workflow_id);
      setType(trigger.type);
      setParts(trigger.config.expression ? cronToParts(trigger.config.expression) : DEFAULT_PARTS);
      setTimezone(trigger.config.timezone ?? "UTC");
      setInputs(
        trigger.config.inputs && Object.keys(trigger.config.inputs).length > 0
          ? JSON.stringify(trigger.config.inputs, null, 2)
          : "",
      );
      setEnabled(trigger.enabled);
    } else {
      setName("");
      setWorkflowId(workflows[0]?.id ?? "");
      setType("cron");
      setParts(DEFAULT_PARTS);
      setTimezone(localZone());
      setInputs("");
      setEnabled(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, trigger?.id]);

  const expression = partsToCron(parts);
  const reading = type === "cron" ? cronToWords(expression) : null;
  const set = <K extends keyof CronParts>(k: K, v: CronParts[K]): void =>
    setParts((p) => ({ ...p, [k]: v }));

  const saving = create.isPending || update.isPending;
  const serverError = create.error ?? update.error ?? remove.error;

  const onSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    setProblem(null);
    if (name.trim() === "") return setProblem("Give it a name so you can find it later.");
    if (workflowId === "") return setProblem("Pick the workflow this should start.");
    if (type === "cron" && expression.split(/\s+/).length !== 5) {
      return setProblem(
        "A cron expression has five parts: minute, hour, day of month, month, day of week. For example 0 9 * * 1-5.",
      );
    }
    let parsedInputs: Record<string, unknown> | undefined;
    if (inputs.trim() !== "") {
      try {
        const v: unknown = JSON.parse(inputs);
        if (typeof v !== "object" || v === null || Array.isArray(v)) throw new Error("not an object");
        parsedInputs = v as Record<string, unknown>;
      } catch {
        return setProblem('The input needs to be a JSON object, like {"topic": "weekly report"}.');
      }
    }
    const config =
      type === "cron"
        ? { expression, timezone: timezone.trim() || "UTC", ...(parsedInputs ? { inputs: parsedInputs } : {}) }
        : parsedInputs
          ? { inputs: parsedInputs }
          : {};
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
          <form className={styles.form} onSubmit={onSubmit} noValidate>
            <div className={styles.field}>
              <Label htmlFor="trigger-name">Name</Label>
              <input
                id="trigger-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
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
                onChange={(e) => setWorkflowId(e.target.value)}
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

            <fieldset className={styles.choice} disabled={editing}>
              <legend>How it starts</legend>
              <label className={styles.option} data-checked={type === "cron" ? "true" : undefined}>
                <input type="radio" name="trigger-type" checked={type === "cron"} onChange={() => setType("cron")} />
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
                  onChange={() => setType("webhook")}
                />
                <span>
                  <span className={styles.optionTitle}>When a URL is called</span>
                  <span className={styles.hint}>You get a private link to call from another app.</span>
                </span>
              </label>
            </fieldset>

            {type === "cron" ? (
              <div className={styles.builder}>
                <div className={styles.row}>
                  <div className={styles.field}>
                    <Label htmlFor="trigger-cadence">Repeat</Label>
                    <select
                      id="trigger-cadence"
                      value={parts.cadence}
                      onChange={(e) => set("cadence", e.target.value as Cadence)}
                    >
                      {CADENCES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {parts.cadence === "minutes" ? (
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
                  {parts.cadence === "hourly" ? (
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
                  {parts.cadence === "weekly" ? (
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
                  {parts.cadence === "daily" || parts.cadence === "weekdays" || parts.cadence === "weekly" ? (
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
                  {parts.cadence === "custom" ? (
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
                    onChange={(e) => setTimezone(e.target.value)}
                    placeholder="Europe/London"
                    spellCheck={false}
                  />
                </div>
              </div>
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
                  onChange={(e) => setInputs(e.target.value)}
                  placeholder={'{"topic": "AI news this week"}'}
                  spellCheck={false}
                  rows={4}
                />
              </div>
            </details>

            <label className={styles.enable} htmlFor="trigger-enabled">
              <Checkbox id="trigger-enabled" checked={enabled} onCheckedChange={(v) => setEnabled(v === true)} />
              <span>
                <span className={styles.optionTitle}>Turned on</span>
                <span className={styles.hint}>Turn it off to keep it without it firing.</span>
              </span>
            </label>

            {problem !== null || serverError !== null ? (
              <p className={styles.error} role="alert">
                {problem ??
                  `Couldn’t save: ${serverError?.message ?? ""}. Check the fields above and try again.`}
              </p>
            ) : null}

            <SheetFooter className={styles.footer}>
              {editing ? (
                <Button
                  type="button"
                  variant="destructive"
                  className={styles.delete}
                  onClick={onDelete}
                  disabled={remove.isPending}
                >
                  {remove.isPending ? "Deleting…" : confirmDelete ? "Yes, delete it" : "Delete"}
                </Button>
              ) : null}
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="default" disabled={saving}>
                {saving ? "Saving…" : editing ? "Save changes" : "Create schedule"}
              </Button>
            </SheetFooter>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
