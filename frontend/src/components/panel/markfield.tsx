"use client";

/**
 * The canvas mark field. One engine, two projections, every route's centrepiece.
 *
 * WHY ONE COMPONENT. Each route needs a large, permanently-moving, data-driven
 * object, and writing a bespoke canvas per route would mean six copies of the
 * devicePixelRatio handling, the resize-without-replaying-the-entrance dance,
 * the theme-aware colour read and the single-clock discipline. The thing that
 * actually differs per route is the data and the projection, so that is what is
 * a prop here.
 *
 * WHY TWO PROJECTIONS AND NOT ONE.
 *   - `dial` wraps the columns around a circle. For a period that closes —
 *     24 hours, 7 days. Drawing a wrapping period as a straight line puts a
 *     cliff at the seam that is an artefact of the drawing, not of the data.
 *   - `grid` lays the columns out left to right. For an axis that does NOT
 *     close — a set (agents, tools, workflows), or a time window with a start
 *     and an end that are not the same instant (the last 6 hours, the last 7
 *     days as a run of days rather than as a week). Bending either into a
 *     circle implies a cycle that does not exist, which is the same lie in
 *     reverse.
 * There is no third projection because there is no third kind of axis here.
 *
 * WHY CANVAS. A field is 1000-2000 marks and all of them move continuously.
 * That many animated DOM nodes costs a style recalc per frame and drops frames
 * on the hardware this product is sold to run on; one canvas costs one paint.
 * The quality of a field comes from its density, and density is only
 * affordable here. (This is the technique the anime.js site uses for its own
 * dense fields.)
 *
 * WHAT MOVES, AND DRIVEN BY WHAT.
 *   - entrance: ONE anime.js animation over plain objects, staggered across the
 *     grid, on the `signature` tier. This is one of the six gated moments.
 *   - sweep: ONE `createTimer`. The arm's position is derived from that clock
 *     analytically, so a 2000-mark field still has exactly one timer.
 *   - data change: a `morph`-tier retarget, never a replay of the entrance. A
 *     figure that re-assembles itself whenever a poll returns is an animation
 *     that says "I re-rendered", which is not information about the system.
 *
 * Reduced motion paints one settled frame and starts no clock at all.
 */

import { animate, createTimer, stagger, utils } from "animejs";
import * as React from "react";

import { ambient, motionIsOff, tier } from "@/lib/motion/tiers";
import { cn } from "@/lib/utils";

/** Mark size in CSS pixels. Square, per the status-mark doctrine. */
const MARK = 3;
/** Fraction of the dial's radius taken by its hole. */
const DIAL_INNER = 0.34;
/** Fraction of a dial sector's arc that marks occupy, leaving a gutter. */
const DIAL_FILL = 0.7;
/** Marks across the field, whatever the category count. See `bands`. */
const MARKS_ACROSS = 110;
/** Fewest rows a derived grid may resolve to, however short the field is. */
const MIN_ROWS = 8;

interface Mark {
  col: number;
  row: number;
  x: number;
  y: number;
  /** Target fill for this mark, 0..1. Animated. */
  value: number;
  /** Entrance progress, 0..1. Animated. */
  charge: number;
}

export type FieldLayout = "dial" | "grid";

export interface MarkFieldProps {
  layout: FieldLayout;
  /** Columns. Hours for a dial; categories or time buckets for a grid. */
  cols: number;
  /**
   * Marks deep per column — the field's resolution along the magnitude axis.
   * Required for a `dial`, where it is the radial depth of the ring. OMIT it
   * for a `grid`: the depth is then derived from the measured height at the
   * same pitch as the columns, which is the only way the lattice comes out
   * square. A fixed count over a variable height gives 20px vertical pitch
   * against 15px horizontal, and the field reads as a sparse dot screen
   * rather than as a surface.
   */
  rows?: number;
  /**
   * Column magnitude in 0..1. A mark lights when its row sits below this.
   * Length must be `cols`; missing entries read as zero.
   */
  magnitudes: readonly number[];
  /** Columns to draw in the failure hue instead of the route hue. */
  alerts?: readonly boolean[];
  /** CSS custom property for the lit colour. Defaults to chart 1. */
  hue?: string;
  /**
   * Sub-columns of marks per column. Raises density without implying detail —
   * each sub-column belongs to the same category as its siblings and no finer
   * reading is offered. Derived from `cols` when omitted, because the useful
   * density is a property of the FIELD, not of how many categories happen to
   * exist: two agents at one column each is six marks and no figure at all.
   */
  bands?: number;
  className?: string;
}

/** Read an `--x: H S% L%` triplet as an `hsl()` string at the given alpha. */
function hsl(styles: CSSStyleDeclaration, token: string, alpha: number): string {
  const triplet = styles.getPropertyValue(token).trim();
  return triplet === ""
    ? `hsl(0 0% 50% / ${alpha})`
    : `hsl(${triplet} / ${alpha})`;
}

/**
 * Rows this field resolves to at its measured size. An explicit `rows` wins;
 * otherwise the grid takes as many rows as fit at the column pitch.
 */
function resolveRows(
  w: number,
  h: number,
  layout: FieldLayout,
  cols: number,
  bands: number,
  rowsProp: number | undefined,
): number {
  if (rowsProp !== undefined) return Math.max(1, rowsProp);
  if (layout === "dial") return 24;
  const stepX = w / (cols * bands + 1);
  return Math.max(MIN_ROWS, Math.floor(h / stepX) - 1);
}

function buildMarks(
  w: number,
  h: number,
  layout: FieldLayout,
  cols: number,
  rows: number,
  bands: number,
): Mark[] {
  const marks: Mark[] = [];
  if (cols <= 0 || rows <= 0) return marks;

  if (layout === "dial") {
    const cx = w / 2;
    const cy = h / 2;
    const outer = Math.min(w, h) / 2 - MARK * 2;
    const inner = outer * DIAL_INNER;
    const arc = (Math.PI * 2) / cols;

    for (let col = 0; col < cols; col += 1) {
      // -90° puts column 0 at the top, so a 24-hour dial reads like a clock.
      const centre = col * arc - Math.PI / 2;
      for (let band = 0; band < bands; band += 1) {
        const spread =
          bands === 1 ? 0 : (band / (bands - 1) - 0.5) * arc * DIAL_FILL;
        const angle = centre + spread;
        for (let row = 0; row < rows; row += 1) {
          const t = rows === 1 ? 0 : row / (rows - 1);
          const r = inner + (outer - inner) * t;
          marks.push({
            col,
            row,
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

  const totalCols = cols * bands;
  const stepX = w / (totalCols + 1);
  // Square lattice. The rows were derived from this same pitch, so dividing
  // the height by them again would only reintroduce the stretch.
  const stepY = stepX;
  for (let col = 0; col < cols; col += 1) {
    for (let band = 0; band < bands; band += 1) {
      const x = stepX * (col * bands + band + 1);
      for (let row = 0; row < rows; row += 1) {
        marks.push({
          col,
          row,
          x,
          // Row 0 at the BOTTOM: a column fills upward, the way a level reads.
          y: h - stepY * (row + 1),
          value: 0,
          charge: 0,
        });
      }
    }
  }
  return marks;
}

export function MarkField({
  layout,
  cols,
  rows: rowsProp,
  magnitudes,
  alerts,
  hue = "--chart-1-display",
  bands: bandsProp,
  className,
}: MarkFieldProps): React.ReactElement {
  // Capped at MARKS_ACROSS, not at some smaller number: a single-category
  // field is exactly the case that needs the most sub-division, and capping it
  // low leaves one workflow drawn as a 50px-pitch dot screen.
  const bands =
    bandsProp ??
    Math.min(MARKS_ACROSS, Math.max(1, Math.round(MARKS_ACROSS / cols)));

  const hostRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const marksRef = React.useRef<Mark[]>([]);
  const sizeRef = React.useRef({ w: 0, h: 0 });
  const drawRef = React.useRef<() => void>(() => undefined);
  const sweepRef = React.useRef(0);
  // Resolved at measure time, so paint and the entrance stagger agree with
  // whatever the last layout actually built.
  const rowsRef = React.useRef(rowsProp ?? 1);

  // Read at paint time rather than closed over, so a poll that changes them
  // does not need the effect below to tear down and rebuild the field.
  const alertsRef = React.useRef<readonly boolean[]>([]);
  alertsRef.current = alerts ?? [];
  const hueRef = React.useRef(hue);
  hueRef.current = hue;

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

        // Distance from the sweep, in columns, wrapped for a dial and plain
        // for a grid — a grid has no seam to wrap across.
        let delta = Math.abs(mark.col / cols - sweepRef.current);
        if (layout === "dial" && delta > 0.5) delta = 1 - delta;
        const glow = Math.exp(-(delta * delta) / 0.0032);

        const lit = mark.value > mark.row / rowsRef.current;
        // The unlit floor is deliberately visible. A field whose empty regions
        // vanish is not an instrument waiting for data, it is a blank corner.
        const alpha = utils.clamp(
          (lit ? 0.92 : 0.22) + glow * (lit ? 0.08 : 0.4),
          0,
          1,
        );

        ctx.fillStyle =
          lit && alertsRef.current[mark.col] === true
            ? hsl(styles, "--state-failed", alpha)
            : hsl(styles, hueRef.current, alpha);
        ctx.globalAlpha = mark.charge;

        const size = MARK * (lit ? 1 : 0.6);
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

    const layoutField = (): void => {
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

      // Carry animated state across a rebuild: a window resize must not replay
      // the entrance.
      const previous = marksRef.current;
      rowsRef.current = resolveRows(w, h, layout, cols, bands, rowsProp);
      const next = buildMarks(w, h, layout, cols, rowsRef.current, bands);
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

    layoutField();
    const observer = new ResizeObserver(layoutField);
    observer.observe(host);

    for (const mark of marksRef.current) {
      mark.value = magnitudes[mark.col] ?? 0;
    }

    if (motionIsOff()) {
      for (const mark of marksRef.current) mark.charge = 1;
      paint();
      return () => {
        observer.disconnect();
      };
    }

    const entrance = animate(marksRef.current, {
      charge: 1,
      delay: stagger(6, {
        grid: [rowsRef.current, cols * bands],
        from: layout === "dial" ? "first" : "center",
      }),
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
    // Geometry only. Data changes are retargeted below rather than rebuilding
    // the field, which would replay the entrance on every poll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, cols, rowsProp, bands]);

  React.useEffect(() => {
    if (marksRef.current.length === 0) return;

    if (motionIsOff()) {
      for (const mark of marksRef.current) mark.value = magnitudes[mark.col] ?? 0;
      drawRef.current();
      return;
    }

    const retarget = animate(marksRef.current, {
      value: {
        to: (_target?: unknown, index?: number): number => {
          const mark = index === undefined ? undefined : marksRef.current[index];
          return mark === undefined ? 0 : (magnitudes[mark.col] ?? 0);
        },
      },
      ...tier("morph"),
    });
    return () => {
      retarget.revert();
    };
  }, [magnitudes]);

  return (
    <div
      ref={hostRef}
      // Decorative: every number a field encodes is also printed as text
      // beside it, so nothing is only available to someone who can see it.
      aria-hidden
      className={cn("relative h-full w-full", className)}
    >
      <canvas ref={canvasRef} className="block" />
    </div>
  );
}
