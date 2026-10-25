"use client";

import * as React from "react";

/** Current time, re-rendering every `everyMs` (default 30s). Null until mounted, to keep SSR stable. */
export function useNow(everyMs = 30_000): Date | null {
  const [now, setNow] = React.useState<Date | null>(null);
  React.useEffect(() => {
    setNow(new Date());
    const t = window.setInterval(() => setNow(new Date()), everyMs);
    return () => window.clearInterval(t);
  }, [everyMs]);
  return now;
}

/** Fraction of the local day elapsed at `d`, 0..1. */
export function dayFraction(d: Date): number {
  return (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400;
}

export function startOfDay(d: Date): number {
  const s = new Date(d);
  s.setHours(0, 0, 0, 0);
  return s.getTime();
}
