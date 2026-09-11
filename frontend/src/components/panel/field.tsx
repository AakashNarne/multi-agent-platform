"use client";

import * as React from "react";
import { animate, createTimer, stagger, utils } from "animejs";

import { type RouteHue } from "@/components/panel/route";
import { ambient, motionIsOff, tier } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { cn } from "@/lib/utils";

/**
 * A dense field of marks, staggered from the centre, permanently alive, whose
 * lit region IS the data.
 *
 * WHY THIS EXISTS, given `instrument.tsx` already draws a trace.
 *
 * The quality bar for this app's motion is animejs.com. Inspecting that page:
 * its hero is a WebGL2 canvas, and every other animated block is an 800×800 2D
 * canvas (`staggering-canvas`, `dotted-grid-canvas`, `easings-dots-canvas`).
 * The feeling those produce does not come from the easing curve — it comes from
 * HUNDREDS of primitive marks moving on staggered offsets. A line and a rail,
 * however well eased, cannot produce it, and neither can DOM: staggering ~700
 * divs means ~700 style recalculations per frame, and the frame budget is gone
 * long before the effect lands. One canvas and one draw call per frame is what
 * buys the density.
 *
 * HOW THE DATA IS DRAWN, and why it is honest.
 *
 * Each column of marks maps to one bucket of the series. A column's magnitude
 * lights that many marks, spread symmetrically about the vertical centre — so
 * the lit region is a profile of the series, read as a shape rather than as a
 * line. Nothing is synthesised: a series of zeroes lights the centre row only,
 * and the field correctly reads as an install that has not run anything yet.
 * The unlit marks stay drawn, because the grid they form is the axis.
 *
 * WHY IT DOES NOT RESTART ON EVERY POLL.
 *
 * The series arrives from React Query and changes identity on every refetch.
 * The marks live in a ref and the entrance animation is keyed to mount only; a
 * new series animates the existing marks' `lit` value toward their new targets
 * rather than rebuilding the field. Without that split, every 30-second poll
 * would replay the entrance and the page would twitch on a timer.
 *
 * REDUCED MOTION. `motionIsOff()` skips the timer entirely and paints one
 * static frame in the settled state — not a fast version of the animation, an
 * absent one. An idle loop that still ran at speed would be the exact thing the
 * preference is asking not to happen.
 */

export interface FieldProps {
  /** Newest value last. Drives the lit profile. */
  values: readonly number[];
  /** Text alternative — the canvas is unreadable to assistive tech without it. */
  label: string;
  hue: RouteHue;
  height?: number;
  className?: string;
}

interface Mark {
  /** Grid coordinates, for the stagger. */
  col: number;
  row: number;
  /** Pixel centre. */
  x: number;
  y: number;
  /** Entrance state, animated once on mount. */
  a: number;
  s: number;
  /** Data charge, animated on every series change. */
  lit: number;
  /** Idle phase offset, so the field breathes unevenly rather than as one. */
  ph: number;
}

/**
 * Mark pitch in CSS pixels. 11 puts roughly 1,400 marks in a 1100×200 band,
 * which is the density that reads as a field rather than as a dot plot. Lower
 * is denser and costs linearly — the cost is one arc() per mark per frame, and
 * 1,400 is comfortably inside a 16ms budget because nothing here touches layout.
 */
const PITCH = 11;
const DOT = 1.5;

/**
 * How present an unlit mark is. This is not a decorative choice: on an install
 * that has not run anything, EVERY mark is unlit, and the resting grid is the
 * entire object. Too faint and the centrepiece reads as a broken empty band
 * rather than as an instrument waiting for data — which was the first thing
 * wrong when this was tried at 0.5.
 */
const REST_ALPHA = 0.9;

/** Rows are always odd, so there is a true centre row for a zero value. */
function oddRows(height: number): number {
  const n = Math.max(3, Math.floor(height / PITCH));
  return n % 2 === 0 ? n - 1 : n;
}

function buildMarks(width: number, height: number): Mark[] {
  const cols = Math.max(2, Math.floor(width / PITCH));
  const rows = oddRows(height);
  const xPad = (width - (cols - 1) * PITCH) / 2;
  const yPad = (height - (rows - 1) * PITCH) / 2;

  const marks: Mark[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      marks.push({
        col,
        row,
        x: xPad + col * PITCH,
        y: yPad + row * PITCH,
        a: 0,
        s: 0,
        lit: 0,
        ph: (col * 7 + row * 13) % 360,
      });
    }
  }
  return marks;
}

/**
 * Target charge per mark for a series: how far this mark's row is from the
 * centre, against the column's normalised magnitude. Returns 1 for a mark
 * inside the profile, a soft edge for the mark at its boundary, 0 outside.
 */
function chargeFor(mark: Mark, rows: number, magnitudes: readonly number[]): number {
  const centre = (rows - 1) / 2;
  const bucket = magnitudes[Math.min(magnitudes.length - 1, mark.col % magnitudes.length)] ?? 0;
  const reach = bucket * centre;
  const distance = Math.abs(mark.row - centre);
  if (distance <= reach) return 1;
  if (distance <= reach + 1) return 1 - (distance - reach);
  return 0;
}

/** Series → 0..1 per column, one bucket per column, newest last. */
function magnitudesFor(values: readonly number[], cols: number): number[] {
  if (values.length === 0) return new Array<number>(cols).fill(0);
  const peak = Math.max(...values);
  const out: number[] = [];
  for (let col = 0; col < cols; col += 1) {
    // Nearest-sample rather than interpolated: an interpolated bucket invents
    // a value between two real readings, which is the sort of small lie a
    // dashboard should not tell.
    const index = Math.min(
      values.length - 1,
      Math.round((col / Math.max(1, cols - 1)) * (values.length - 1)),
    );
    out.push(peak <= 0 ? 0 : (values[index] ?? 0) / peak);
  }
  return out;
}

export function Field({
  values,
  label,
  hue,
  height = 168,
  className,
}: FieldProps): React.ReactElement {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const marksRef = React.useRef<Mark[]>([]);
  const rowsRef = React.useRef(0);
  const valuesRef = React.useRef(values);
  valuesRef.current = values;

  const { ref } = useAnimeScope<HTMLDivElement>((self) => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    const ctx = canvas.getContext("2d");
    if (ctx === null) return;

    const style = getComputedStyle(canvas);
    const lit = style.getPropertyValue(`--chart-${hue}-display`).trim();
    const glow = style.getPropertyValue(`--chart-${hue}-glow`).trim();
    const grid = style.getPropertyValue("--grid").trim();

    let width = 0;
    let box = 0;

    const draw = (clock: number): void => {
      ctx.clearRect(0, 0, width, box);
      const drift = ambient("breathe");

      for (const mark of marksRef.current) {
        if (mark.a <= 0.001) continue;
        // The idle breath. Analytic from one clock rather than an animation per
        // mark: 700 anime instances would each carry their own timing state for
        // a value that is a sine of the same clock.
        const breath =
          drift === 0 ? 1 : 0.82 + 0.18 * Math.sin((clock / drift) * Math.PI * 2 + mark.ph);

        const charge = mark.lit;
        const radius = DOT * mark.s * (0.62 + 0.95 * charge) * breath;
        if (radius <= 0.05) continue;

        ctx.beginPath();
        ctx.arc(mark.x, mark.y, radius, 0, Math.PI * 2);
        if (charge > 0.01) {
          ctx.fillStyle = `hsl(${lit} / ${(0.25 + 0.75 * charge) * mark.a * breath})`;
          ctx.shadowColor = `hsl(${glow})`;
          ctx.shadowBlur = 6 * charge;
        } else {
          ctx.fillStyle = `hsl(${grid} / ${REST_ALPHA * mark.a * breath})`;
          ctx.shadowBlur = 0;
        }
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    };

    /** Re-lay the grid for the current size and re-target every charge. */
    const layout = (): void => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = rect.width;
      box = height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(box * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      marksRef.current = buildMarks(width, box);
      rowsRef.current = oddRows(box);
    };

    layout();

    const cols = Math.max(2, Math.floor(width / PITCH));
    const rows = rowsRef.current;
    const magnitudes = magnitudesFor(valuesRef.current, cols);

    if (motionIsOff()) {
      // One settled frame. No timer, no entrance.
      for (const mark of marksRef.current) {
        mark.a = 1;
        mark.s = 1;
        mark.lit = chargeFor(mark, rows, magnitudes);
      }
      draw(0);
      return;
    }

    // THE ENTRANCE. One anime.js animation over ~700 plain objects — no DOM, so
    // each target costs a number interpolation and nothing else. The grid
    // stagger from the centre is what turns a fade into an event.
    animate(marksRef.current, {
      a: [0, 1],
      s: [0, 1],
      delay: stagger(9, { grid: [cols, rows], from: "center" }),
      ...tier("signature"),
    });

    animate(marksRef.current, {
      // The `{ to }` form with anime's own FunctionValue signature: every
      // parameter optional, and the target left as `unknown` because anime
      // types it as a DOM Target and these are plain objects. Written any other
      // way it structurally matches the EasingFunction overload and fails to
      // type against a custom property like `lit`.
      lit: {
        to: (_target?: unknown, index?: number): number => {
          const mark = index === undefined ? undefined : marksRef.current[index];
          return mark === undefined ? 0 : chargeFor(mark, rows, magnitudes);
        },
      },
      delay: stagger(9, { grid: [cols, rows], from: "center" }),
      ...tier("signature"),
    });

    // One render loop for the whole field, running for as long as the field is
    // mounted. The scope owns it, so it stops on unmount; engine.defaults sets
    // pauseOnDocumentHidden, so a backgrounded tab costs nothing.
    const renderer = createTimer({
      duration: Number.POSITIVE_INFINITY,
      onUpdate: (timer) => draw(timer.currentTime),
    });

    const observer = new ResizeObserver(() => {
      const before = marksRef.current;
      layout();
      const nextCols = Math.max(2, Math.floor(width / PITCH));
      const nextRows = rowsRef.current;
      const nextMagnitudes = magnitudesFor(valuesRef.current, nextCols);
      // A resize rebuilds the grid, so there is nothing to animate from —
      // adopt the settled state rather than replaying the entrance at every
      // drag of a window edge.
      for (const mark of marksRef.current) {
        mark.a = before.length === 0 ? 0 : 1;
        mark.s = 1;
        mark.lit = chargeFor(mark, nextRows, nextMagnitudes);
      }
    });
    observer.observe(canvas);

    self.add("retarget", () => {
      const currentCols = Math.max(2, Math.floor(width / PITCH));
      const next = magnitudesFor(valuesRef.current, currentCols);
      animate(marksRef.current, {
        lit: {
          to: (_target?: unknown, index?: number): number => {
            const mark = index === undefined ? undefined : marksRef.current[index];
            return mark === undefined ? 0 : chargeFor(mark, rowsRef.current, next);
          },
        },
        ...tier("morph"),
      });
    });

    return () => {
      observer.disconnect();
      renderer.pause();
    };
  }, [hue, height]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <canvas
        ref={canvasRef}
        style={{ height, width: "100%", display: "block" }}
        role="img"
        aria-label={label}
      />
    </div>
  );
}

/** Exported for the one test that asserts the profile is a real reading. */
export const __testing = { magnitudesFor, chargeFor, oddRows, utils };
