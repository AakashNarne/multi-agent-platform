import { POSE_ORDER, type Pose } from "@/components/machine";

/*
 * The landing's scroll stage in one place. Each chapter is a section with
 * `data-chapter="<pose>"`; on desktop it becomes a track `track × 100svh` tall,
 * and the master timeline, the HUD ticks and the keyboard jumps all read their
 * positions from here. Positions are in viewport heights (vh units) measured
 * from the top of the stage wrapper.
 */

export interface StageChapter {
  pose: Pose;
  /** HUD label. */
  label: string;
  /** Track height in viewport heights. */
  track: number;
}

export const STAGE_CHAPTERS: readonly StageChapter[] = [
  { pose: "assembled", label: "assembled", track: 1 },
  { pose: "role", label: "role", track: 1 },
  { pose: "tools", label: "tools", track: 1 },
  { pose: "memory", label: "memory", track: 1 },
  { pose: "model", label: "model", track: 1 },
  { pose: "schedule", label: "schedule", track: 1 },
  { pose: "running", label: "run", track: 2 },
];

if (process.env.NODE_ENV !== "production" && STAGE_CHAPTERS.some((c, i) => c.pose !== POSE_ORDER[i])) {
  throw new Error("STAGE_CHAPTERS must follow POSE_ORDER");
}

export const LAST_CHAPTER = STAGE_CHAPTERS.length - 1;

/** Total wrapper height in vh. */
export const TOTAL_VH = STAGE_CHAPTERS.reduce((sum, c) => sum + c.track, 0);

/** Scroll distance in vh while the wrapper is pinned (enter "top top" → leave "bottom bottom"). */
export const SCROLL_VH = TOTAL_VH - 1;

/** Track top of each chapter in vh. Each chapter's copy is centred and its pose lands here. */
export const CHAPTER_TOP: readonly number[] = STAGE_CHAPTERS.map((_, i) =>
  STAGE_CHAPTERS.slice(0, i).reduce((sum, c) => sum + c.track, 0),
);

/** Track top of chapter k in vh (0 outside the table). */
export const topOf = (k: number): number => CHAPTER_TOP[k] ?? 0;

/**
 * The move into chapter k runs from the moment chapter k-1's copy is centred to the moment k's
 * is: segments sit back to back, so the machine is always moving while the stage scrolls.
 */
export const segmentOf = (k: number): readonly [number, number] => [topOf(k - 1), topOf(k)];

/** After the run pose lands, the rest of the pinned scroll plays the run (tape and dial). */
export const RUN_SPAN: readonly [number, number] = [topOf(LAST_CHAPTER), SCROLL_VH];

/** Inline custom properties for the stage root: `--track-<pose>` per chapter. */
export const TRACK_VARS: Readonly<Record<string, string>> = Object.fromEntries(
  STAGE_CHAPTERS.map((c) => [`--track-${c.pose}`, String(c.track)]),
);

/** Scroll position (vh from the wrapper top) → HUD value 0..LAST_CHAPTER, linear between track tops. */
export function hudValueAt(y: number): number {
  if (y <= 0) return 0;
  for (let k = 1; k <= LAST_CHAPTER; k++) {
    const a = topOf(k - 1);
    const b = topOf(k);
    if (y < b) return k - 1 + (y - a) / (b - a);
  }
  return LAST_CHAPTER;
}

/** Inverse of hudValueAt over [0, LAST_CHAPTER]. */
export function scrollAtHudValue(v: number): number {
  const c = Math.min(Math.max(v, 0), LAST_CHAPTER);
  const k = Math.min(Math.floor(c), LAST_CHAPTER - 1);
  return topOf(k) + (c - k) * (topOf(k + 1) - topOf(k));
}

/** Index of the active chapter at scroll position y (vh): chapter k from halfway through its move. */
export function activeChapterAt(y: number): number {
  let active = 0;
  for (let k = 1; k <= LAST_CHAPTER; k++) {
    const [a, b] = segmentOf(k);
    if (y >= (a + b) / 2) active = k;
  }
  return active;
}

export const HUD_INDEX = (k: number): string => String(k).padStart(2, "0");
