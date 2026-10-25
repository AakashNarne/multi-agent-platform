"use client";

import * as React from "react";
import { animate, stagger, svg } from "animejs";

import { cx } from "@/lib/css";
import { EASE, useAnimeScope } from "@/lib/motion";

import type { RunMark } from "./run-marks";
import styles from "./dial.module.css";

/**
 * An agent's day as a 24-hour instrument dial: a tick ring (hours), run arcs
 * coloured by outcome, dashed arcs for runs still scheduled today, and a hand
 * at the current time. Midnight is at the top; time runs clockwise.
 *
 * Every number on it is also printed beside it by the caller, so the dial is a
 * reading aid, never the only place information lives.
 */
export interface DialProps {
  marks: readonly RunMark[];
  /** Upcoming runs today, as day fractions. */
  scheduled?: readonly number[];
  /** 0..1 of the day; null hides the hand (pre-hydration). */
  now: number | null;
  /** Hub readout (e.g. today's run count) and a short caption under it. */
  label: string;
  caption?: string;
  /** Agent identity colour, drawn as the hub ring. */
  color: string;
  /** 0..1 progress of a live run; draws the inner progress ring. */
  progress?: number | null;
  size?: number;
  /** Accessible summary, e.g. "4 runs today, 1 failed". */
  title: string;
  className?: string;
}

const C = 60; // viewBox centre; the dial is drawn in a 120 x 120 box
const R_TICK = 50;
const R_ARC = 41;

function polar(r: number, f: number): [number, number] {
  const a = f * Math.PI * 2 - Math.PI / 2;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}

function arcPath(r: number, f0: number, f1: number): string {
  const [x0, y0] = polar(r, f0);
  const [x1, y1] = polar(r, f1);
  const large = f1 - f0 > 0.5 ? 1 : 0;
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

const TICKS = Array.from({ length: 96 }, (_, i) => i); // every 15 minutes

export function Dial({
  marks,
  scheduled = [],
  now,
  label,
  caption,
  color,
  progress = null,
  size = 184,
  title,
  className,
}: DialProps): React.ReactElement {
  const markKey = marks.map((m) => `${m.id}:${m.kind}`).join("|");
  const root = useAnimeScope<SVGSVGElement>(
    ({ reduced }) => {
      if (reduced) return;
      animate(svg.createDrawable("[data-arc]"), {
        draw: ["0 0", "0 1"],
        duration: 700,
        delay: stagger(40, { start: 120 }),
        ease: EASE.out,
      });
      animate("[data-hand]", {
        rotate: [-30, 0],
        opacity: [0, 1],
        duration: 900,
        ease: EASE.out,
      });
    },
    [markKey],
  );

  const handAngle = now === null ? 0 : now * 360;

  return (
    <svg
      ref={root}
      className={cx(styles.dial, className)}
      width={size}
      height={size}
      viewBox="-8 -8 136 136"
      role="img"
      aria-label={title}
    >
      <circle className={styles.face} cx={C} cy={C} r={R_TICK + 4} />
      <circle className={styles.ring} cx={C} cy={C} r={R_TICK + 4} />
      {TICKS.map((i) => {
        const major = i % 24 === 0;
        const hour = i % 4 === 0;
        const [x0, y0] = polar(R_TICK - (major ? 6 : hour ? 4 : 2), i / 96);
        const [x1, y1] = polar(R_TICK, i / 96);
        return (
          <line
            key={i}
            className={major ? styles.tickMajor : styles.tick}
            x1={x0}
            y1={y0}
            x2={x1}
            y2={y1}
          />
        );
      })}
      {[0, 6, 12, 18].map((h) => {
        const [x, y] = polar(R_TICK + 12, h / 24);
        return (
          <text key={h} className={styles.hourLabel} x={x} y={y + 2.5} textAnchor="middle">
            {String(h).padStart(2, "0")}
          </text>
        );
      })}
      <circle className={styles.ring} cx={C} cy={C} r={R_ARC} opacity={0.5} />
      {scheduled.map((f, i) => (
        <path key={`s${i}`} className={styles.scheduled} d={arcPath(R_ARC, f, Math.min(f + 1 / 96, 1))} />
      ))}
      {marks.map((m) => (
        <path key={m.id} data-arc className={cx(styles.arc, styles[m.kind])} d={arcPath(R_ARC, m.start, m.end)} />
      ))}
      {progress !== null ? (
        <>
          <circle className={styles.progressTrack} cx={C} cy={C} r={25} />
          <path
            className={styles.progress}
            d={arcPath(25, 0, Math.max(0.001, Math.min(progress, 0.999)))}
          />
        </>
      ) : null}
      {now !== null ? (
        <g data-hand style={{ transformOrigin: `${C}px ${C}px` }}>
          <g transform={`rotate(${handAngle} ${C} ${C})`}>
            <line className={styles.handTail} x1={C} y1={C + 8} x2={C} y2={C} />
            <line className={styles.hand} x1={C} y1={C} x2={C} y2={C - R_TICK + 1} />
            <circle className={styles.liveDot} cx={C} cy={C - R_TICK + 1} r={1.6} />
          </g>
        </g>
      ) : null}
      <circle className={styles.hub} cx={C} cy={C} r={17} stroke={color} />
      <text className={styles.hubText} x={C} y={caption ? C + 2 : C + 4} textAnchor="middle">
        {label}
      </text>
      {caption ? (
        <text className={styles.hubCaption} x={C} y={C + 9.5} textAnchor="middle">
          {caption}
        </text>
      ) : null}
    </svg>
  );
}
