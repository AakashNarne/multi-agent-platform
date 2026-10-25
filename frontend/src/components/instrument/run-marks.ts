import type { RunRead } from "@/lib/api/types";

import { startOfDay } from "./use-now";

export type MarkKind = "ok" | "failed" | "live" | "queued" | "cancelled";

/** One run placed on today's 24h scale. Fractions are 0..1 of the local day. */
export interface RunMark {
  id: string;
  kind: MarkKind;
  start: number;
  end: number;
}

const MIN_SPAN = 1 / 96; // fifteen minutes, so a 200ms run still reads as a mark on the dial

export function markKind(status: RunRead["status"]): MarkKind {
  switch (status) {
    case "completed":
      return "ok";
    case "failed":
      return "failed";
    case "running":
      return "live";
    case "pending":
      return "queued";
    case "cancelled":
      return "cancelled";
  }
}

/** Today's runs as marks on the dial. Runs from before midnight are dropped. */
export function todaysMarks(runs: readonly RunRead[], now: Date): RunMark[] {
  const day0 = startOfDay(now);
  const nowF = (now.getTime() - day0) / 86_400_000;
  const out: RunMark[] = [];
  for (const r of runs) {
    const kind = markKind(r.status);
    const raw = new Date(r.started_at ?? r.created_at).getTime();
    // A run still going from before midnight is shown from 00:00.
    if (raw < day0 && kind !== "live") continue;
    const t0 = Math.max(raw, day0);
    const start = (t0 - day0) / 86_400_000;
    const endT = r.completed_at ? new Date(r.completed_at).getTime() : null;
    let end = endT !== null ? (endT - day0) / 86_400_000 : kind === "live" ? nowF : start;
    if (end - start < MIN_SPAN) end = start + MIN_SPAN;
    out.push({ id: r.id, kind, start, end: Math.min(end, 1) });
  }
  return out.sort((a, b) => a.start - b.start);
}
