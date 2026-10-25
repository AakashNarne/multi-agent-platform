/**
 * Cron expressions in plain English, for the patterns people actually write:
 * every N minutes, hourly, every N hours, daily at a time, weekdays,
 * weekends, specific days of the week, and a day of the month. Anything else
 * returns null and the caller shows "Custom schedule" beside the raw
 * expression rather than a wrong reading.
 */

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function isInt(s: string): boolean {
  return /^\d+$/.test(s);
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function at(h: number, m: number): string {
  return `${pad(h)}:${pad(m)}`;
}

function ordinal(n: number): string {
  const s = n % 100;
  if (s >= 11 && s <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function joinWords(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? "";
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** Expands a day-of-week field (`1-5`, `0,6`, `mon,wed`, `7`) into 0..6, or null if it isn't one. */
function parseDays(field: string): number[] | null {
  const names = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const toNum = (s: string): number | null => {
    const lower = s.toLowerCase();
    const idx = names.indexOf(lower);
    if (idx >= 0) return idx;
    if (!isInt(s)) return null;
    const n = Number(s);
    if (n < 0 || n > 7) return null;
    return n === 7 ? 0 : n;
  };
  const out = new Set<number>();
  for (const part of field.split(",")) {
    const range = part.split("-");
    if (range.length === 2) {
      const a = toNum(range[0] ?? "");
      const b = toNum(range[1] ?? "");
      if (a === null || b === null) return null;
      // 5-7 is Friday to Sunday; 7 normalised to 0 would break the loop.
      const end = range[1] === "7" ? 7 : b;
      if (end < a) return null;
      for (let d = a; d <= end; d++) out.add(d % 7);
    } else if (range.length === 1) {
      const n = toNum(part);
      if (n === null) return null;
      out.add(n);
    } else {
      return null;
    }
  }
  return [...out].sort((a, b) => a - b);
}

function daysPhrase(days: readonly number[]): string {
  const key = days.join(",");
  if (key === "1,2,3,4,5") return "Weekdays";
  if (key === "0,6") return "Weekends";
  if (key === "0,1,2,3,4,5,6") return "Every day";
  if (days.length === 1) return `Every ${DAY_NAMES[days[0] ?? 0]}`;
  return `${joinWords(days.map((d) => `${DAY_NAMES[d] ?? ""}s`))}`;
}

/** "*\/15 * * * *" → "Every 15 minutes". Returns null for patterns it doesn't recognise. */
export function cronToWords(expression: string): string | null {
  const parts = expression.trim().split(/\s+/);
  if (parts.length !== 5) return null;
  const [min = "", hour = "", dom = "", mon = "", dow = ""] = parts;

  const anyDate = dom === "*" && mon === "*";
  const anyDay = dow === "*" || dow === "?";

  // Minute-level patterns.
  if (anyDate && anyDay && hour === "*") {
    if (min === "*") return "Every minute";
    const step = /^\*\/(\d+)$/.exec(min);
    if (step) {
      const n = Number(step[1]);
      return n === 1 ? "Every minute" : `Every ${n} minutes`;
    }
    if (isInt(min)) {
      const m = Number(min);
      return m === 0 ? "Every hour, on the hour" : `Every hour, ${m} ${m === 1 ? "minute" : "minutes"} past`;
    }
    return null;
  }

  // Every N hours.
  const hourStep = /^\*\/(\d+)$/.exec(hour);
  if (anyDate && anyDay && hourStep && isInt(min)) {
    const n = Number(hourStep[1]);
    const m = Number(min);
    const suffix = m === 0 ? "" : `, ${m} ${m === 1 ? "minute" : "minutes"} past`;
    return n === 1 ? `Every hour${suffix}` : `Every ${n} hours${suffix}`;
  }

  if (!isInt(min)) return null;
  const m = Number(min);

  // Several fixed hours: "0 9,17 * * *".
  const hours = hour.split(",");
  if (!hours.every(isInt)) return null;
  const times = joinWords(hours.map((h) => at(Number(h), m)));

  if (anyDate && anyDay) return `Every day at ${times}`;

  if (anyDate && !anyDay) {
    const days = parseDays(dow);
    if (days === null) return null;
    return `${daysPhrase(days)} at ${times}`;
  }

  if (isInt(dom) && anyDay) {
    const d = ordinal(Number(dom));
    if (mon === "*") return `On the ${d} of every month at ${times}`;
    if (isInt(mon)) return `Every year on ${MONTH_NAMES[Number(mon) - 1] ?? "?"} ${Number(dom)} at ${times}`;
  }

  return null;
}

/* ---------------------------------------------------- builder presets --- */

export type Cadence = "minutes" | "hourly" | "daily" | "weekdays" | "weekly" | "custom";

export interface CronParts {
  cadence: Cadence;
  everyMinutes: number;
  minute: number;
  time: string; // HH:MM
  weekday: number; // 0..6
  custom: string;
}

export const DEFAULT_PARTS: CronParts = {
  cadence: "daily",
  everyMinutes: 15,
  minute: 0,
  time: "09:00",
  weekday: 1,
  custom: "0 9 * * 1-5",
};

function splitTime(time: string): [number, number] {
  const [h = "9", m = "0"] = time.split(":");
  const hh = Math.min(23, Math.max(0, Number(h) || 0));
  const mm = Math.min(59, Math.max(0, Number(m) || 0));
  return [hh, mm];
}

/** The builder's choices as a cron expression. */
export function partsToCron(p: CronParts): string {
  const [h, m] = splitTime(p.time);
  switch (p.cadence) {
    case "minutes":
      return `*/${Math.min(59, Math.max(1, Math.round(p.everyMinutes)))} * * * *`;
    case "hourly":
      return `${Math.min(59, Math.max(0, Math.round(p.minute)))} * * * *`;
    case "daily":
      return `${m} ${h} * * *`;
    case "weekdays":
      return `${m} ${h} * * 1-5`;
    case "weekly":
      return `${m} ${h} * * ${p.weekday}`;
    case "custom":
      return p.custom.trim();
  }
}

/** Reads an existing expression back into the builder; unknown shapes open as custom. */
export function cronToParts(expression: string): CronParts {
  const base: CronParts = { ...DEFAULT_PARTS, custom: expression };
  const parts = expression.trim().split(/\s+/);
  if (parts.length !== 5) return { ...base, cadence: "custom" };
  const [min = "", hour = "", dom = "", mon = "", dow = ""] = parts;
  const step = /^\*\/(\d+)$/.exec(min);
  if (step && hour === "*" && dom === "*" && mon === "*" && dow === "*") {
    return { ...base, cadence: "minutes", everyMinutes: Number(step[1]) };
  }
  if (isInt(min) && hour === "*" && dom === "*" && mon === "*" && dow === "*") {
    return { ...base, cadence: "hourly", minute: Number(min) };
  }
  if (isInt(min) && isInt(hour) && dom === "*" && mon === "*") {
    const time = at(Number(hour), Number(min));
    if (dow === "*") return { ...base, cadence: "daily", time };
    if (dow === "1-5") return { ...base, cadence: "weekdays", time };
    if (/^[0-6]$/.test(dow)) return { ...base, cadence: "weekly", time, weekday: Number(dow) };
  }
  return { ...base, cadence: "custom" };
}

export { DAY_NAMES };
