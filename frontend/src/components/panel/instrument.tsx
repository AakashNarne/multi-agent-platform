"use client";

import * as React from "react";
import { createAnimatable, createTimer } from "animejs";

import { Field } from "@/components/panel/field";
import { type RouteHue } from "@/components/panel/route";
import { springTier } from "@/lib/motion/springs";
import { ambient, motionIsOff, tier } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { useIsomorphicLayoutEffect } from "@/lib/motion/use-isomorphic-layout-effect";
import { cn } from "@/lib/utils";

/**
 * The centerpiece: one large, permanently-moving, data-driven object per route.
 *
 * This is the answer to two complaints that turned out to be the same
 * complaint. A screen reads as empty when nothing on it is big, and it reads as
 * dead when nothing on it moves — and the fix for both is a single object that
 * is large and alive, rather than more small static things or more decorative
 * texture. animejs.com works exactly this way: their pages have plenty of air,
 * and it never reads as emptiness because one instrument is always running in
 * the middle of it.
 *
 * Four things make it an instrument rather than a chart in a box:
 *
 *   the rail      a segmented bar across the top whose filled proportion is one
 *                 real ratio the route cares about — success rate, agents
 *                 armed, schedule coverage. Lit segments carry a glow.
 *   the trace     the series itself, drawn in the saturated display hue with a
 *                 canvas shadow, redrawn with a tokenised sweep on every change.
 *   the scan      a hairline on the ambient clock, so the object is still alive
 *                 when the data has not moved in a minute — which on a quiet
 *                 install is most of the time.
 *   the readouts  three live figures beside it, which are also the accessible
 *                 fallback for everything the canvas draws.
 *
 * Honesty rules, both of which cost more code than ignoring them would:
 *
 *   - Near-empty is drawn as near-empty. The axis renders its ticks and labels
 *     for hours with no data, and `projection` states in words what would fill
 *     them. No synthetic data, ever, and no decorative filler standing in for
 *     numbers that do not exist yet.
 *   - `live` is a real run executing, not an idle flourish. The particle
 *     travelling the trace starts when a run starts and stops when it stops.
 *
 * Canvas rather than SVG, for the reason `sparkline.tsx` gives: this redraws on
 * every poll and a per-point DOM node would be reconciled each time. Colours
 * are read from computed styles so a theme flip repaints correctly.
 */

export interface InstrumentSeries {
  /** Newest value last. Fewer than two points renders the flat baseline. */
  values: readonly number[];
  /** Text alternative. A trace with no caption is unreadable to AT. */
  label: string;
}

export interface InstrumentRail {
  /** What the ratio means, in words. Rendered as the rail's own label. */
  label: string;
  value: number;
  max: number;
}

/** How many segments the rail is divided into. One per hour of a rolling day. */
const RAIL_SEGMENTS = 24;

export function Instrument({
  hue,
  series,
  height = 132,
  caption,
  rail,
  ticks,
  projection,
  live = false,
  bare = false,
  readouts,
  className,
}: {
  hue: RouteHue;
  series: InstrumentSeries;
  height?: number;
  /** Mono line under the trace, describing what the series is. */
  caption: string;
  /** The one real ratio the top rail encodes. Omitted, no rail is drawn. */
  rail?: InstrumentRail;
  /** Axis labels, left to right. Drawn whether or not there is data above them. */
  ticks?: readonly string[];
  /** One plain sentence about what would fill an empty window. */
  projection?: string;
  /** A run is executing right now. Sends a lit particle along the trace. */
  live?: boolean;
  /**
   * Hero mode: no frame, no padding, no rule under the trace — the object sits
   * directly on the page ground and the glow is what gives it an edge. Used
   * where the instrument IS the fold rather than a section of one.
   */
  bare?: boolean;
  /** Right-hand column of live numbers. Three or four reads best. */
  readouts?: React.ReactNode;
  className?: string;
}): React.ReactElement {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const { values, label } = series;

  useIsomorphicLayoutEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (canvas === null || parent === null || parent === undefined) return;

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

    const styles = getComputedStyle(canvas);
    const stroke = styles.color;
    // The grid colour rides on the canvas's own border-top COLOUR, which is
    // readable whether or not the border has any width — so hero mode can keep
    // the rules and lose the visible frame by zeroing the width alone.
    const grid = styles.borderTopColor;
    const glow = hueGlow(hue);

    const pad = 6;
    const usable = height - pad * 2;

    const drawGrid = (): void => {
      ctx.strokeStyle = grid;
      ctx.lineWidth = 1;
      // Quarter-height rules on the half-pixel, so a 1px line stays 1px.
      for (let i = 0; i <= 4; i += 1) {
        const y = Math.round(pad + (usable / 4) * i) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    };

    if (values.length < 2) {
      ctx.clearRect(0, 0, width, height);
      drawGrid();
      return;
    }

    // Floor at zero for an all-positive series. Scaling to the observed
    // minimum instead would put a quiet day's flat line hard against the
    // bottom edge with no area under it — a band that reads as broken rather
    // than as quiet.
    const lo = Math.min(...values);
    const min = lo >= 0 ? 0 : lo;
    const max = Math.max(...values);
    const span = max - min || 1;
    const step = width / (values.length - 1);
    const pointAt = (i: number, v: number): [number, number] => [
      i * step,
      pad + usable - ((v - min) / span) * usable,
    ];

    /** Position along the whole trace at 0..1, interpolated between points. */
    const traceAt = (t: number): [number, number] => {
      const exact = t * (values.length - 1);
      const i = Math.min(values.length - 2, Math.floor(exact));
      const frac = exact - i;
      const a = values[i] ?? 0;
      const b = values[i + 1] ?? 0;
      const [ax, ay] = pointAt(i, a);
      const [bx, by] = pointAt(i + 1, b);
      return [ax + (bx - ax) * frac, ay + (by - ay) * frac];
    };

    const draw = (progress: number, particle: number | null): void => {
      ctx.clearRect(0, 0, width, height);
      drawGrid();

      const shown = Math.max(2, Math.ceil(values.length * progress));
      const path = new Path2D();
      for (let i = 0; i < shown; i += 1) {
        const v = values[i];
        if (v === undefined) continue;
        const [x, y] = pointAt(i, v);
        if (i === 0) path.moveTo(x, y);
        else path.lineTo(x, y);
      }

      // Area under the trace, at low alpha. The fill is what gives the band
      // mass — a bare 1px line across 130px of height reads as an empty box
      // with a scratch in it.
      const area = new Path2D(path);
      const lastX = (shown - 1) * step;
      area.lineTo(lastX, height - pad);
      area.lineTo(0, height - pad);
      area.closePath();
      // A vertical gradient rather than a flat alpha. At band size the two are
      // indistinguishable; at hero size a flat wash reads as a grey rectangle
      // with a line on top, and the gradient is what makes the trace look lit
      // from the line downwards.
      // Keyed to the trace's own high point rather than to the canvas, so a
      // quiet day whose peak is a third of the way up still gets the full
      // gradient under it instead of the washed-out tail of one.
      let topY = height - pad;
      for (let i = 0; i < shown; i += 1) {
        const v = values[i];
        if (v === undefined) continue;
        topY = Math.min(topY, pointAt(i, v)[1]);
      }
      const wash = ctx.createLinearGradient(0, topY, 0, height - pad);
      wash.addColorStop(0, hueGlow(hue, bare ? 0.5 : 0.3));
      wash.addColorStop(0.55, hueGlow(hue, bare ? 0.16 : 0.1));
      wash.addColorStop(1, hueGlow(hue, 0.02));
      ctx.fillStyle = wash;
      ctx.fill(area);

      // The glow goes on the stroke and nothing else. A shadow under the fill
      // would smear the whole band; under the line it reads as the trace being
      // lit rather than drawn, which is the entire point of the display hue.
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.strokeStyle = stroke;
      ctx.shadowColor = glow;
      // Two passes. One wide, soft and half-strength for the bloom, one tight
      // and solid for the line itself. A single shadowed stroke either glows
      // and looks blurred or stays sharp and does not glow; stacking them is
      // how a lit filament actually reads.
      if (bare) {
        ctx.globalAlpha = 0.55;
        ctx.shadowBlur = 30;
        ctx.lineWidth = 3;
        ctx.stroke(path);
        ctx.globalAlpha = 1;
      }
      ctx.shadowBlur = bare ? 14 : 10;
      ctx.lineWidth = bare ? 2.25 : 1.75;
      ctx.stroke(path);
      ctx.restore();

      const last = values[shown - 1];
      if (last !== undefined) {
        const [x, y] = pointAt(shown - 1, last);
        const cx = Math.min(width - 4, Math.round(x));
        const cy = Math.round(y);
        if (bare) {
          ctx.save();
          ctx.shadowColor = glow;
          ctx.shadowBlur = 18;
          ctx.fillStyle = stroke;
          ctx.beginPath();
          ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = stroke;
          ctx.fillRect(cx - 2, cy - 2, 4, 4);
        }
      }

      if (particle !== null) {
        const [px, py] = traceAt(particle);
        ctx.save();
        ctx.shadowColor = glow;
        ctx.shadowBlur = 14;
        ctx.fillStyle = stroke;
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    if (motionIsOff()) {
      draw(1, null);
      return;
    }

    // A local handle, not a ref: under StrictMode the effect runs twice and a
    // ref shared across both instances means the first instance's cleanup
    // cancels the SECOND instance's frame, freezing the trace part-drawn.
    let handle: number | null = null;
    const { duration } = tier("morph");
    const travel = live ? ambient("sweep") : 0;
    const start = performance.now();

    const tick = (now: number): void => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // The particle only exists while a run does, and only once the trace it
      // travels has finished arriving.
      const particle =
        travel > 0 && t === 1 ? ((elapsed - duration) % travel) / travel : null;
      draw(t, particle);
      if (t < 1 || particle !== null) handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);

    return () => {
      if (handle !== null) cancelAnimationFrame(handle);
    };
    // `values` is almost always a fresh array literal from the caller's
    // `.map()`, so depending on its identity would restart the draw on every
    // poll and the trace would never finish arriving. The serialisation is the
    // actual dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values.join(","), height, hue, live, bare]);

  /*
   * Idle life: the rail and the scan line lean a few pixels toward the pointer,
   * damped by a spring. This is the change that stops the object reading as a
   * picture of data — it responds before you have clicked anything, the way a
   * physical instrument does when you lean over it.
   *
   * createAnimatable rather than a state update per mousemove: the transform is
   * written straight to the element, so React never re-renders and the canvas
   * never repaints for a pointer move.
   */
  const { ref: fieldRef } = useAnimeScope<HTMLDivElement>(() => {
    const root = fieldRef.current;
    if (root === null) return;
    if (motionIsOff() || ambient("drift") === 0) return;

    const parallax = root.querySelector<HTMLElement>("[data-parallax]");
    if (parallax === null) return;

    const drift = createAnimatable(parallax, {
      // springTier, not createSpring — createSpring is deprecated in 4.5 and
      // logs on every call. "carry" is the loose, heavy spring: the parallax is
      // a large surface leaning, and it should lag the pointer.
      x: springTier("carry"),
      y: springTier("carry"),
    });
    const { x: setX, y: setY } = drift;
    if (typeof setX !== "function" || typeof setY !== "function") return;

    const onMove = (event: Event): void => {
      const box = root.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      const pointer = event as PointerEvent;
      const dx = (pointer.clientX - box.left) / box.width - 0.5;
      const dy = (pointer.clientY - box.top) / box.height - 0.5;
      setX(dx * 14);
      setY(dy * 8);
    };
    const onLeave = (): void => {
      setX(0);
      setY(0);
    };

    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    return () => {
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
    };
  }, [hue]);

  return (
    <div className={cn("flex min-w-0 flex-col lg:flex-row", className)}>
      <div
        ref={fieldRef}
        className={cn(
          "relative min-w-0 flex-1 overflow-hidden",
          bare ? "" : "p-3",
        )}
      >
        <div data-parallax className="relative">
          {rail === undefined ? null : <Rail hue={hue} rail={rail} live={live} />}

          {/*
            The scan line. Ambient clock, transform only, and it is the reason
            the band still reads as live when the series has not changed in a
            minute.
          */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 w-full"
          >
            <div
              className={cn("h-full w-px animate-sweep opacity-50", hueBgDisplay(hue))}
            />
          </div>

          <div
            className="relative w-full"
            style={{ height }}
            role="img"
            aria-label={label}
          >
            {/*
              The mark field, behind the trace. It carries the same series, so
              the two are readings of one thing rather than two decorations —
              the trace gives the exact shape, the field gives the density that
              makes the object read as an instrument. See field.tsx for why the
              density has to be canvas.
            */}
            <div className="pointer-events-none absolute inset-0">
              <Field
                values={series.values}
                label={label}
                hue={hue}
                height={height}
              />
            </div>
            <canvas
              ref={canvasRef}
              className={cn(
                "relative block",
                bare ? "border-t-0 border-faint/60" : "border-t border-faint",
                hueTextDisplay(hue),
              )}
            />
          </div>
        </div>

        {ticks === undefined ? null : (
          <div
            aria-hidden
            className="mt-1 flex justify-between font-mono text-label text-metadata"
          >
            {ticks.map((t, i) => (
              <span key={`${t}-${i}`}>{t}</span>
            ))}
          </div>
        )}

        <p className="mt-2 font-mono text-label uppercase text-metadata">
          {caption}
        </p>

        {projection === undefined ? null : (
          <p className="mt-1 text-dense text-muted">{projection}</p>
        )}
      </div>

      {readouts !== undefined ? (
        <div
          className={cn(
            "grid shrink-0 grid-cols-2 lg:w-64 lg:grid-cols-1",
            bare
              ? ""
              : "border-t border-faint lg:border-l lg:border-t-0",
          )}
        >
          {readouts}
        </div>
      ) : null}
    </div>
  );
}

/**
 * The rail. Twenty-four segments, the leading `value/max` of them lit.
 *
 * A ratio drawn as a proportion of discrete cells is readable at a glance from
 * across the room in a way a percentage in text is not, which is why every
 * physical instrument has one. The number is still written next to it, because
 * a glance is not a reading.
 */
function Rail({
  hue,
  rail,
  live,
}: {
  hue: RouteHue;
  rail: InstrumentRail;
  live: boolean;
}): React.ReactElement {
  const share = rail.max > 0 ? Math.min(1, rail.value / rail.max) : 0;
  const litCount = Math.round(share * RAIL_SEGMENTS);

  const railRef = React.useRef<HTMLDivElement>(null);

  /*
   * The rail is the part that is alive when nothing else is.
   *
   * A highlight travels the segments on the ambient clock whether or not a run
   * is executing — this is the "permanently moving" half of the centrepiece
   * rule, and it is what stops a quiet install from reading as a screenshot.
   * While a run IS executing the whole rail breathes underneath the travelling
   * highlight, so "something is happening right now" and "something is powered"
   * stay two distinguishable states rather than one.
   *
   * Both run off `ambient()`, which returns 0 when the user has asked for less
   * motion — and a 0 here means do not start the loop at all, so at reduced and
   * off the rail is simply a static ratio, correctly lit.
   */
  React.useEffect(() => {
    const element = railRef.current;
    if (element === null) return;

    const segments = [...element.children] as HTMLElement[];
    const travel = ambient("sweep");
    const breathe = live ? ambient("breathe") : 0;

    const reset = (): void => {
      element.style.opacity = "1";
      for (const seg of segments) seg.style.opacity = "";
    };

    if (travel === 0 && breathe === 0) {
      reset();
      return;
    }

    const start = performance.now();
    const timer = createTimer({
      duration: travel > 0 ? travel : breathe,
      loop: true,
      onUpdate: () => {
        const now = performance.now() - start;

        if (breathe > 0) {
          const phase = (now % breathe) / breathe;
          element.style.opacity = String(
            0.68 + 0.32 * Math.sin(phase * Math.PI * 2),
          );
        }

        if (travel === 0) return;
        // The highlight runs a little past the end of the rail before it wraps,
        // so there is a beat of darkness between passes instead of the head
        // reappearing the instant the tail leaves.
        const head = ((now % travel) / travel) * (RAIL_SEGMENTS * 1.25);
        for (let i = 0; i < segments.length; i += 1) {
          const seg = segments[i];
          if (seg === undefined) continue;
          const distance = Math.abs(i - head);
          const boost = distance > 3 ? 0 : (1 - distance / 3) ** 2;
          seg.style.opacity = String(0.55 + 0.45 * boost);
        }
      },
    });

    return () => {
      timer.revert();
      reset();
    };
  }, [live, litCount]);

  return (
    <div className="mb-2 flex items-center gap-3">
      <div ref={railRef} className="flex min-w-0 flex-1 gap-[3px]">
        {Array.from({ length: RAIL_SEGMENTS }, (_, i) => {
          const lit = i < litCount;
          return (
            <span
              key={i}
              aria-hidden
              className={cn(
                "h-1.5 min-w-0 flex-1 transition-colors duration-motion-standard ease-morph",
                lit ? hueBgDisplay(hue) : "bg-faint/40",
              )}
              style={
                lit
                  ? { boxShadow: `0 0 6px ${hueGlow(hue, 0.55)}` }
                  : undefined
              }
            />
          );
        })}
      </div>
      <span className="shrink-0 font-mono text-label uppercase text-metadata">
        {rail.label}
      </span>
    </div>
  );
}

/**
 * The saturated sibling of the route hue, for the canvas stroke and the rail.
 * Kept local for the same reason `hueText` in route.tsx is: that one is about
 * headline type, and sharing it would mean a change to headline colour
 * silently retinted every trace.
 */
function hueTextDisplay(hue: RouteHue): string {
  return (
    {
      1: "text-display-1",
      2: "text-display-2",
      3: "text-display-3",
      4: "text-display-4",
      5: "text-display-5",
    } as const
  )[hue];
}

function hueBgDisplay(hue: RouteHue): string {
  return (
    {
      1: "bg-display-1",
      2: "bg-display-2",
      3: "bg-display-3",
      4: "bg-display-4",
      5: "bg-display-5",
    } as const
  )[hue];
}

/**
 * The glow hue as a colour string. Read from the custom property rather than
 * hardcoded so a theme flip — or a future palette change — moves the glow with
 * everything else. Canvas needs a real colour, not a class.
 */
function hueGlow(hue: RouteHue, alpha = 0.7): string {
  if (typeof window === "undefined") return "transparent";
  const triplet = getComputedStyle(document.documentElement)
    .getPropertyValue(`--chart-${hue}-glow`)
    .trim();
  return triplet === "" ? "transparent" : `hsl(${triplet} / ${alpha})`;
}

/** One cell of the `readouts` column. */
export function InstrumentReadout({
  label,
  value,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="flex min-w-0 flex-col justify-center gap-0.5 border-b border-faint px-4 py-2.5 last:border-b-0 max-lg:even:border-l">
      <span className="truncate font-mono text-label uppercase text-metadata">
        {label}
      </span>
      <span className="font-mono text-section tabular-nums text-foreground">
        {value}
      </span>
      {hint !== undefined ? (
        <span className="truncate font-mono text-label text-metadata">{hint}</span>
      ) : null}
    </div>
  );
}
