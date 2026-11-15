/**
 * The display vocabulary for a run's state. Deliberately not the backend's set
 * — `pending` is a queue position, which this calls `queued`, and `completed`
 * is an outcome, which this calls `ok`.
 */
export type Status =
  | "idle"
  | "queued"
  | "running"
  | "ok"
  | "failed"
  | "cancelled";

import type { RunRead } from "@/lib/api/types";

/**
 * The backend's run states and the panel's status vocabulary are deliberately
 * not the same set — `pending` is a queue position, which the panel calls
 * `queued`, and `completed` is an outcome, which it calls `ok`. Mapping in one
 * place stops each surface inventing its own translation.
 */
export function runStatus(status: RunRead["status"]): Status {
  switch (status) {
    case "pending":
      return "queued";
    case "running":
      return "running";
    case "completed":
      return "ok";
    case "failed":
      return "failed";
    case "cancelled":
      return "cancelled";
  }
}

/**
 * The one word a run's state is called on screen, everywhere.
 *
 * There used to be two vocabularies competing: the raw backend value in some
 * places ("pending", "completed") and the panel's own status name in others
 * ("queued", "ok"), so the same run could be described two ways on one screen.
 * The API keeps its values; this is what a person reads.
 */
export function statusWord(status: RunRead["status"]): string {
  switch (status) {
    case "pending":
      return "Queued";
    case "running":
      return "Running";
    case "completed":
      return "Done";
    case "failed":
      return "Failed";
    case "cancelled":
      return "Stopped";
  }
}

/** Relative for anything inside a day, absolute beyond it. */
export function relativeTime(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return `${Math.floor(diff)}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return new Date(iso).toLocaleDateString();
}

export function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function duration(started: string | null, completed: string | null): string {
  if (started === null || completed === null) return "—";
  const ms = new Date(completed).getTime() - new Date(started).getTime();
  if (ms < 0) return "—";
  return formatMs(ms);
}

export function formatMs(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(2)}s`;
  return `${(ms / 60_000).toFixed(2)}m`;
}

/**
 * Runs per hour over the last `hours`, oldest bucket first.
 *
 * The series behind every route's `Instrument`. Shared here rather than per route
 * because four surfaces want the same shape of the same data, and four copies
 * would drift on the first change to what counts as "in the window".
 */
export function runsPerHour(runs: readonly RunRead[], hours: number): number[] {
  const out = new Array<number>(hours).fill(0);
  const now = Date.now();
  for (const r of runs) {
    const age = now - new Date(r.created_at).getTime();
    if (age < 0) continue;
    const back = Math.floor(age / 3_600_000);
    if (back >= hours) continue;
    const i = hours - 1 - back;
    out[i] = (out[i] ?? 0) + 1;
  }
  return out;
}
