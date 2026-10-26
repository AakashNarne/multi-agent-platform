import type { TriggerRead, TriggerType, WorkflowRead } from "@/lib/api/types";

import { DEFAULT_PARTS, cronToParts, type CronParts } from "./cron-words";
import type { TriggerConfigInput } from "./trigger-api";

/** Everything the trigger form edits. */
export interface TriggerDraft {
  name: string;
  workflowId: string;
  type: TriggerType;
  parts: CronParts;
  timezone: string;
  inputs: string;
  enabled: boolean;
}

function localZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

/** The form's starting point: the trigger being edited, or a blank one. */
export function initialDraft(
  trigger: TriggerRead | null,
  workflows: readonly WorkflowRead[],
): TriggerDraft {
  if (trigger !== null) {
    return {
      name: trigger.name,
      workflowId: trigger.workflow_id,
      type: trigger.type,
      parts: trigger.config.expression ? cronToParts(trigger.config.expression) : DEFAULT_PARTS,
      timezone: trigger.config.timezone ?? "UTC",
      inputs:
        trigger.config.inputs && Object.keys(trigger.config.inputs).length > 0
          ? JSON.stringify(trigger.config.inputs, null, 2)
          : "",
      enabled: trigger.enabled,
    };
  }
  return {
    name: "",
    workflowId: workflows[0]?.id ?? "",
    type: "cron",
    parts: DEFAULT_PARTS,
    timezone: localZone(),
    inputs: "",
    enabled: true,
  };
}

/** A whole number from a number input, clamped to [min, max]; null when the
 *  field is empty or not a number, so a half-typed value never reaches cron. */
export function boundedInt(raw: string, min: number, max: number): number | null {
  if (raw.trim() === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/**
 * Validate the draft and build the trigger's config, or name the first
 * problem in words.
 */
export function draftToConfig(
  draft: TriggerDraft,
  expression: string,
): { config: TriggerConfigInput } | { problem: string } {
  if (draft.name.trim() === "") return { problem: "Give it a name so you can find it later." };
  if (draft.workflowId === "") return { problem: "Pick the workflow this should start." };
  if (draft.type === "cron" && expression.split(/\s+/).length !== 5) {
    return {
      problem:
        "A cron expression has five parts: minute, hour, day of month, month, day of week. For example 0 9 * * 1-5.",
    };
  }
  let parsedInputs: Record<string, unknown> | undefined;
  if (draft.inputs.trim() !== "") {
    try {
      const v: unknown = JSON.parse(draft.inputs);
      if (typeof v !== "object" || v === null || Array.isArray(v)) throw new Error("not an object");
      parsedInputs = v as Record<string, unknown>;
    } catch {
      return { problem: 'The input needs to be a JSON object, like {"topic": "weekly report"}.' };
    }
  }
  const config =
    draft.type === "cron"
      ? {
          expression,
          timezone: draft.timezone.trim() || "UTC",
          ...(parsedInputs ? { inputs: parsedInputs } : {}),
        }
      : parsedInputs
        ? { inputs: parsedInputs }
        : {};
  return { config };
}
