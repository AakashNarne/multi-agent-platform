"use client";

/**
 * The Overview centrepiece: a 24-hour dial drawn as a field of marks.
 *
 * WHY A DIAL AND NOT A CHART. The thing this screen has to answer in one look
 * is "what has this install been doing today". That is a time axis with a hard
 * period — 24 hours, wrapping — and a line chart draws a period as a straight
 * segment that falls off a cliff at midnight. A dial closes the loop, so "busy
 * in the evening, quiet overnight" is a shape rather than a reading exercise.
 *
 * WHY CANVAS AND NOT DOM. There are ~500 marks here and every one of them moves
 * continuously. That is a compositor's job, not the layout engine's: 500
 * animated DOM nodes costs a style recalc per frame and drops frames on the
 * kind of machine this product is sold to run on. One canvas costs one paint.
 * This is the technique the anime.js site itself uses for its dense fields —
 * the quality comes from the number of marks, and the number of marks is only
 * affordable on canvas.
 *
 * WHAT IS ANIMATED, AND BY WHAT.
 *   - entrance: one anime.js animation over plain mark objects, staggered from
 *     the centre outward, on the `signature` tier (this is one of the six).
 *   - sweep: a single `createTimer` clock. The arm's angle is derived from the
 *     clock analytically, so there is exactly one timer for the whole figure
 *     rather than one animation per mark.
 *   - data change: a `morph`-tier retarget of `value`, never a replay of the
 *     entrance. A figure that re-assembles itself every time a poll returns is
 *     an animation that says "I re-rendered", which is not information.
 *
 * Reduced motion paints one settled frame and starts no clock at all.
 */

import { animate, createTimer, stagger, utils } from "animejs";
import * as React from "react";

import { ambient, motionIsOff, tier } from "@/lib/motion/tiers";
import { cn } from "@/lib/utils";

/** Sectors. One per hour of the day; index 0 is the hour 23 hours ago. */
const SECTORS = 24;
/** Marks per sector, inner to outer. The dial's radial resolution. */
const RINGS = 22;
/**
 * Marks ACROSS each sector's arc. Three columns per hour, not one: at this
 * size a single column per hour leaves the rim so sparse that the figure reads
 * as scattered dots rather than as a dial. The triplet still encodes exactly
 * one hour — no sub-hour precision is implied, and none is drawn.
 */
const COLS = 3;
/** Mark size in CSS pixels. Square, per the status-mark doctrine. */
const MARK = 2;
/** Fraction of the radius the dial's hole takes. */
const INNER = 0.34;

interface Mark {
  /** Sector index, 0..SECTORS-1. */
  sector: number;
  /** Ring index, 0..RINGS-1. */
  ring: number;
  x: number;
  y: number;
  /** 0..1, how far this mark's ring is below its sector's magnitude. */
  value: number;
  /** 0..1 entrance progress. */
  charge: number;
}

export interface DialHour {
  /** Runs started in this hour. */
  runs: number;
  /** Of those, how many failed. */
  failed: number;
}

export interface DialProps {
  /** Exactly SECTORS entries, oldest first. Short arrays are padded with zero. */
  hours: readonly DialHour[];
  className?: string;
}

/** Read an `--x: H S% L%` triplet as an `hsl()` string at the given alpha. */
function hsl(styles: CSSStyleDeclaration, token: string, alpha: number): string {
  const triplet = styles.getPropertyValue(token).trim();
  return triplet === ""
    ? `hsl(0 0% 50% / ${alpha})`
    : `hsl(${triplet} / ${alpha})`;
}

function buildMarks(w: number, h: number): Mark[] {
  const cx = w / 2;
  const cy = h / 2;
  const outer = Math.min(w, h) / 2 - MARK * 2;
  const inner = outer * INNER;
  const marks: Mark[] = [];

  const sectorArc = (Math.PI * 2) / SECTORS;

  for (let sector = 0; sector < SECTORS; sector += 1) {
    // -90° puts hour 0 at the top; the dial reads clockwise like a clock face.
    const centreAngle = sector * sectorArc - Math.PI / 2;
    for (let col = 0; col < COLS; col += 1) {
      // Spread across 70% of the sector's arc, leaving a visible gutter so the
      // hour boundaries stay readable as spokes.
      const spread = (col / (COLS - 1) - 0.5) * sectorArc * 0.7;
      const angle = centreAngle + spread;
      for (let ring = 0; ring < RINGS; ring += 1) {
        const t = ring / (RINGS - 1);
        const r = inner + (outer - inner) * t;
        marks.push({
          sector,
          ring,
          x: cx + Math.cos(angle) * r,
          y: cy + Math.sin(angle) * r,
          value: 0,
          charge: 0,
        });
      }
    }
  }
  return marks;
}

/**
 * Per-sector magnitude in 0..1, normalised against the busiest hour so a quiet
 * install still reads as a shape rather than as a flat ring. An hour with any
 * activity at all gets a visible floor: "one run" and "no runs" must not look
 * the same.
 */
function magnitudes(hours: readonly DialHour[]): number[] {
  const runs = Array.from({ length: SECTORS }, (_, i) => hours[i]?.runs ?? 0);
  const peak = Math.max(...runs);
  if (peak === 0) return runs.map(() => 0);
  return runs.map((n) => (n === 0 ? 0 : 0.18 + 0.82 * (n / peak)));
}

export function Dial({ hours, className }: DialProps): React.ReactElement {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const marksRef = React.useRef<Mark[]>([]);
  const sizeRef = React.useRef({ w: 0, h: 0 });
  const drawRef = React.useRef<() => void>(() => undefined);

  // Failure ratio per sector, read straight at draw time — it recolours marks
  // rather than moving them, so it needs no animation of its own.
  const failRef = React.useRef<number[]>([]);
  failRef.current = Array.from({ length: SECTORS }, (_, i) => {
    const hour = hours[i];
    if (hour === undefined || hour.runs === 0) return 0;
    return hour.failed / hour.runs;
  });

  // The sweep arm's angle, in turns. Written by the clock, read by the painter.
  const sweepRef = React.useRef(0);

  React.useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (host === null || canvas === null) return;

    const ctx = canvas.getContext("2d");
    if (ctx === null) return;

    const paint = (): void => {
      const { w, h } = sizeRef.current;
      if (w === 0 || h === 0) return;

      const styles = getComputedStyle(canvas);

      ctx.clearRect(0, 0, w, h);

      for (const mark of marksRef.current) {
        if (mark.charge <= 0.001) continue;

        // Angular distance from the sweep arm, wrapped to [0, 0.5] turns.
        const sectorTurn = mark.sector / SECTORS;
        let delta = Math.abs(sectorTurn - sweepRef.current);
        if (delta > 0.5) delta = 1 - delta;
        // A narrow trailing glow, so the arm reads as passing over the field
        // rather than as a line drawn on top of it.
        const glow = Math.exp(-(delta * delta) / 0.0032);

        const lit = mark.value > mark.ring / RINGS;
        // The unlit floor is deliberately visible. A dial whose quiet hours
        // are invisible has no dial in it — a fresh install with no runs would
        // show an empty corner instead of an instrument waiting for data. The
        // floor is set against the pale end of the LIGHT theme, which is the
        // harder ground of the two; dark gets the same values and reads fine.
        const alpha = utils.clamp(
          (lit ? 0.9 : 0.42) + glow * (lit ? 0.1 : 0.5),
          0,
          1,
        );

        const fail = failRef.current[mark.sector] ?? 0;
        ctx.fillStyle = lit
          ? fail > 0.5
            ? hsl(styles, "--state-failed", alpha)
            : hsl(styles, "--chart-1-display", alpha)
          : // Unlit marks take the route hue too, just weakly: a grey field
            // behind a coloured one reads as two figures, not one instrument.
            hsl(styles, "--chart-1-display", alpha);
        ctx.globalAlpha = mark.charge;

        const size = MARK * (lit ? 1 : 0.75);
        ctx.fillRect(
          Math.round(mark.x - size / 2),
          Math.round(mark.y - size / 2),
          size,
          size,
        );
      }
      ctx.globalAlpha = 1;
    };

    drawRef.current = paint;

    const layout = (): void => {
      const rect = host.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      sizeRef.current = { w, h };

      // Rebuilding drops the marks' animated state, so carry it across: a
      // window resize must not replay the entrance.
      const previous = marksRef.current;
      const next = buildMarks(w, h);
      for (let i = 0; i < next.length; i += 1) {
        const before = previous[i];
        const after = next[i];
        if (before !== undefined && after !== undefined) {
          after.value = before.value;
          after.charge = before.charge;
        }
      }
      marksRef.current = next;
      paint();
    };

    layout();

    const observer = new ResizeObserver(layout);
    observer.observe(host);

    const mags = magnitudes(hours);
    for (const mark of marksRef.current) {
      mark.value = mags[mark.sector] ?? 0;
    }

    if (motionIsOff()) {
      for (const mark of marksRef.current) mark.charge = 1;
      paint();
      return () => observer.disconnect();
    }

    // Entrance. One animation, every mark, staggered outward from the centre.
    const entrance = animate(marksRef.current, {
      charge: 1,
      delay: stagger(6, { grid: [RINGS, SECTORS * COLS], from: "first" }),
      ...tier("signature"),
    });

    const period = ambient("drift");
    const clock = createTimer({
      onUpdate: (self) => {
        if (period > 0) sweepRef.current = (self.currentTime / period) % 1;
        paint();
      },
    });

    return () => {
      observer.disconnect();
      entrance.revert();
      clock.revert();
    };
    // The entrance runs once per mount. Data changes are retargeted below
    // rather than re-running this effect, which would replay it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Data retarget: move the marks to their new magnitudes on the morph tier.
  React.useEffect(() => {
    if (marksRef.current.length === 0) return;
    const mags = magnitudes(hours);

    if (motionIsOff()) {
      for (const mark of marksRef.current) mark.value = mags[mark.sector] ?? 0;
      drawRef.current();
      return;
    }

    const retarget = animate(marksRef.current, {
      value: {
        to: (_target?: unknown, index?: number): number => {
          const mark = index === undefined ? undefined : marksRef.current[index];
          return mark === undefined ? 0 : (mags[mark.sector] ?? 0);
        },
      },
      ...tier("morph"),
    });
    return () => {
      retarget.revert();
    };
  }, [hours]);

  return (
    <div
      ref={hostRef}
      // Decorative: every number it encodes is also printed as text beside it.
      aria-hidden
      className={cn("relative h-full w-full", className)}
    >
      <canvas ref={canvasRef} className="block" />
    </div>
  );
}
