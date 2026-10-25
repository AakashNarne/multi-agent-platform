"use client";

import * as React from "react";
import { animate, stagger } from "animejs";

import { EASE, useAnimeScope } from "@/lib/motion";

import type { RunMark } from "./run-marks";
import styles from "./day-timeline.module.css";

/**
 * The day as a horizontal tick scale in a dark pill: one mark per run, failed
 * runs taller and rust, scheduled runs outlined, and a rust needle at now.
 * The window is `from`..`to` hours, so a quiet night doesn't waste the width.
 */
export function DayTimeline({
  marks,
  scheduled = [],
  now,
  from = 6,
  to = 24,
  end,
  label = "Today's runs",
}: {
  marks: readonly RunMark[];
  scheduled?: readonly number[];
  now: Date | null;
  from?: number;
  to?: number;
  end?: React.ReactNode;
  label?: string;
}): React.ReactElement {
  const span = to - from;
  const pos = (f: number): number => ((f * 24 - from) / span) * 100;
  const inView = (f: number): boolean => f * 24 >= from && f * 24 <= to;
  const nowF =
    now === null ? null : (now.getHours() * 60 + now.getMinutes()) / 1440;

  const key = marks.length;
  const root = useAnimeScope<HTMLDivElement>(
    ({ reduced }) => {
      if (reduced) return;
      animate("[data-run]", {
        scaleY: [0, 1],
        opacity: [0, 1],
        duration: 500,
        delay: stagger(18),
        ease: EASE.out,
      });
    },
    [key],
  );

  const hours = Array.from({ length: span * 2 + 1 }, (_, i) => from + i / 2);

  return (
    <div className={styles.pill} ref={root} role="group" aria-label={label}>
      <span className={styles.clock} suppressHydrationWarning>
        {now === null
          ? "--:--"
          : now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false })}
      </span>
      <div className={styles.track}>
        {hours.map((h) => (
          <React.Fragment key={h}>
            <span
              className={`${styles.tick} ${Number.isInteger(h) ? styles.tickHour : ""}`}
              style={{ left: `${((h - from) / span) * 100}%` }}
            />
            {Number.isInteger(h) && h % 3 === 0 ? (
              <span className={styles.hour} style={{ left: `${((h - from) / span) * 100}%` }}>
                {String(h % 24).padStart(2, "0")}
              </span>
            ) : null}
          </React.Fragment>
        ))}
        {marks.filter((m) => inView(m.start)).map((m) => (
          <span
            key={m.id}
            data-run
            data-kind={m.kind}
            className={styles.run}
            style={{
              left: `${pos(m.start)}%`,
              width: `max(2px, ${Math.max(0, pos(Math.min(m.end, to / 24)) - pos(m.start))}%)`,
            }}
            title={m.kind}
          />
        ))}
        {scheduled.filter(inView).map((f, i) => (
          <span key={`s${i}`} data-kind="scheduled" className={styles.run} style={{ left: `${pos(f)}%` }} />
        ))}
        {nowF !== null && inView(nowF) ? (
          <span className={styles.now} style={{ left: `${pos(nowF)}%` }} aria-hidden="true" />
        ) : null}
      </div>
      <div className={styles.end}>{end}</div>
    </div>
  );
}
