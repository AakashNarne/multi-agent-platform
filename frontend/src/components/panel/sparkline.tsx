"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { motionIsOff, tier } from "@/lib/motion/tiers";
import { useIsomorphicLayoutEffect } from "@/lib/motion/use-isomorphic-layout-effect";

/**
 * An inline trend line, drawn on canvas rather than as SVG.
 *
 * Canvas because these are small, numerous, and redrawn on every poll: a
 * 24-point sparkline as SVG is 24 DOM nodes React has to reconcile, and a wall
 * of them is a thousand. On canvas it is one node and one paint.
 *
 * The endpoint is emphasised with a filled square, because the last value is
 * the only one anybody reads precisely — the rest of the line is shape.
 *
 * Colours are pulled from the live computed styles rather than passed in, so a
 * theme flip repaints correctly without the parent knowing a repaint is owed.
 */
export function Sparkline({
  values,
  className,
  height = 24,
  /** Draws the line in over `standard` on arrival. Off inside dense tables. */
  animateIn = true,
  label,
}: {
  values: readonly number[];
  className?: string;
  height?: number;
  animateIn?: boolean;
  /** Text alternative — a sparkline with no caption is unreadable to AT. */
  label: string;
}): React.ReactElement {
  const ref = React.useRef<HTMLCanvasElement>(null);

  useIsomorphicLayoutEffect(() => {
    const canvas = ref.current;
    if (canvas === null) return;
    const parent = canvas.parentElement;
    if (parent === null) return;

    const dpr = window.devicePixelRatio || 1;
    const width = parent.clientWidth;
    if (width === 0) return;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    if (ctx === null) return;
    ctx.scale(dpr, dpr);

    // The canvas carries a text colour class, so `color` is the resolved
    // token for the current theme. Reading it here rather than taking a prop
    // means a theme flip repaints correctly without the parent knowing.
    const stroke = getComputedStyle(canvas).color;

    if (values.length < 2) {
      ctx.clearRect(0, 0, width, height);
      return;
    }

    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const pad = 2;
    const usable = height - pad * 2;
    const step = width / (values.length - 1);

    const pointAt = (i: number, v: number): [number, number] => [
      i * step,
      pad + usable - ((v - min) / span) * usable,
    ];

    const draw = (progress: number): void => {
      ctx.clearRect(0, 0, width, height);
      const shown = Math.max(2, Math.ceil(values.length * progress));

      ctx.beginPath();
      ctx.lineWidth = 1;
      ctx.lineJoin = "round";
      ctx.strokeStyle = stroke;
      for (let i = 0; i < shown; i += 1) {
        const v = values[i];
        if (v === undefined) continue;
        const [x, y] = pointAt(i, v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // The endpoint: a 3px square on the pixel grid, matching the status
      // mark's geometry rather than introducing a second indicator shape.
      const lastIndex = shown - 1;
      const last = values[lastIndex];
      if (last !== undefined) {
        const [x, y] = pointAt(lastIndex, last);
        ctx.fillStyle = stroke;
        ctx.fillRect(Math.min(width - 3, Math.round(x) - 1), Math.round(y) - 1, 3, 3);
      }
    };

    if (!animateIn || motionIsOff()) {
      draw(1);
      return;
    }

    // A local handle, not a ref: under StrictMode the effect runs twice and a
    // ref shared across both instances means the first instance's cleanup
    // cancels the SECOND instance's frame, freezing the line part-drawn.
    let handle: number | null = null;
    const { duration } = tier("standard");
    const start = performance.now();
    const tick = (now: number): void => {
      const t = Math.min(1, (now - start) / duration);
      draw(t);
      if (t < 1) handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);

    return () => {
      if (handle !== null) cancelAnimationFrame(handle);
    };
  }, [values, height, animateIn]);

  return (
    <div
      className={cn("relative w-full", className)}
      style={{ height }}
      role="img"
      aria-label={label}
    >
      <canvas ref={ref} className="block text-accent-text" />
    </div>
  );
}
