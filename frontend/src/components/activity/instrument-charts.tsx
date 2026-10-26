"use client";

/**
 * The chart vocabulary for Insights, drawn in the instrument language:
 * hairline axes, tick marks, mono tick labels, marks drawn as strokes so
 * anime.js can draw them in. Every mark that should draw in carries
 * `data-draw`; the route owns the single entrance animation.
 */

import * as React from "react";

import styles from "./charts.module.css";

/* ------------------------------------------------------------ measure --- */

/** Width of an element, tracked. Starts at `fallback` so the first paint has geometry. */
export function useWidth<T extends HTMLElement>(fallback = 600): [React.RefObject<T | null>, number] {
  const ref = React.useRef<T>(null);
  const [width, setWidth] = React.useState(fallback);
  React.useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w !== undefined && w > 0) setWidth(Math.round(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/** Rounds up to 1, 2 or 5 × 10^n so axis ticks land on readable numbers. */
export function niceMax(v: number): number {
  if (v <= 0) return 1;
  const mag = 10 ** Math.floor(Math.log10(v));
  const n = v / mag;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * mag;
}

/* ----------------------------------------------------------- hour dial --- */

export interface HourSlot {
  hour: number;
  ok: number;
  failed: number;
  other: number;
}

const DC = 160;
const R_IN = 54;
const R_OUT = 122;
const R_TICK = 138;

function polar(r: number, f: number): [number, number] {
  const a = f * Math.PI * 2 - Math.PI / 2;
  return [DC + r * Math.cos(a), DC + r * Math.sin(a)];
}

/**
 * Runs per clock hour as radial strokes on a 24-hour dial. Midnight at the
 * top, time clockwise; failures stack outward in rust; a rust hand marks now.
 */
export function HourDial({
  slots,
  nowFraction,
  total,
  caption,
}: {
  slots: readonly HourSlot[];
  nowFraction: number | null;
  total: number;
  caption: string;
}): React.ReactElement {
  const max = niceMax(Math.max(1, ...slots.map((s) => s.ok + s.failed + s.other)));
  const len = (n: number): number => (n / max) * (R_OUT - R_IN);
  const ticks = Array.from({ length: 96 }, (_, i) => i);
  const rings = [0.5, 1].map((k) => R_IN + k * (R_OUT - R_IN));

  return (
    <svg
      className={styles.dial}
      viewBox="0 0 320 320"
      role="img"
      aria-label={caption}
    >
      {/* the scale */}
      <circle cx={DC} cy={DC} r={R_TICK + 8} className={styles.ring} />
      {rings.map((r) => (
        <circle key={r} cx={DC} cy={DC} r={r} className={styles.grid} />
      ))}
      <circle cx={DC} cy={DC} r={R_IN} className={styles.ring} />
      {ticks.map((i) => {
        const hour = i % 4 === 0;
        const major = i % 24 === 0;
        const [x0, y0] = polar(R_TICK - (major ? 9 : hour ? 6 : 3), i / 96);
        const [x1, y1] = polar(R_TICK, i / 96);
        return (
          <line
            key={i}
            x1={x0}
            y1={y0}
            x2={x1}
            y2={y1}
            className={major ? styles.tickMajor : hour ? styles.tick : styles.tickMinor}
          />
        );
      })}
      {[0, 6, 12, 18].map((h) => {
        const [x, y] = polar(R_TICK + 16, h / 24);
        return (
          <text key={h} x={x} y={y} className={styles.dialLabel} textAnchor="middle" dominantBaseline="central">
            {String(h).padStart(2, "0")}
          </text>
        );
      })}

      {/* the reading */}
      {slots.map((s) => {
        const f = (s.hour + 0.5) / 24;
        const segs: Array<[number, string, string]> = [
          [s.ok, styles.markOk ?? "", "done"],
          [s.other, styles.markOther ?? "", "other"],
          [s.failed, styles.markFailed ?? "", "failed"],
        ];
        let r = R_IN + 3;
        return (
          <g key={s.hour}>
            <title>
              {`${String(s.hour).padStart(2, "0")}:00 · ${s.ok + s.failed + s.other} runs${s.failed > 0 ? `, ${s.failed} failed` : ""}`}
            </title>
            {segs.map(([n, cls, k]) => {
              if (n <= 0) return null;
              const r0 = r;
              r += len(n);
              const [x0, y0] = polar(r0, f);
              const [x1, y1] = polar(r, f);
              return <line key={k} data-draw x1={x0} y1={y0} x2={x1} y2={y1} className={cls} />;
            })}
          </g>
        );
      })}

      {nowFraction !== null ? (
        (() => {
          const [x0, y0] = polar(R_IN - 6, nowFraction);
          const [x1, y1] = polar(R_TICK + 4, nowFraction);
          return <line x1={x0} y1={y0} x2={x1} y2={y1} className={styles.hand} data-draw />;
        })()
      ) : null}

      <text x={DC} y={DC - 6} className={styles.dialFigure} textAnchor="middle" dominantBaseline="central">
        {total}
      </text>
      <text x={DC} y={DC + 20} className={styles.dialSub} textAnchor="middle" dominantBaseline="central">
        runs, 24h
      </text>
    </svg>
  );
}

/* ---------------------------------------------------------- bar chart --- */

export interface Series {
  key: string;
  label: string;
  /** One of: ink, ink2, faint, failed. Maps to a stroke class. */
  tone: "ink" | "ink2" | "faint" | "failed";
  values: readonly number[];
}

const PAD = { top: 12, right: 8, bottom: 26, left: 44 };

function toneClass(tone: Series["tone"]): string {
  switch (tone) {
    case "ink":
      return styles.toneInk ?? "";
    case "ink2":
      return styles.toneInk2 ?? "";
    case "faint":
      return styles.toneFaint ?? "";
    case "failed":
      return styles.toneFailed ?? "";
  }
}

function XAxis({
  labels,
  x,
  plotH,
  width,
}: {
  labels: readonly string[];
  x: (i: number) => number;
  plotH: number;
  width: number;
}): React.ReactElement {
  const every = Math.max(1, Math.ceil(labels.length / Math.max(2, Math.floor((width - PAD.left) / 64))));
  return (
    <g>
      <line x1={PAD.left} x2={width - PAD.right} y1={PAD.top + plotH} y2={PAD.top + plotH} className={styles.axis} />
      {labels.map((l, i) =>
        i % every === 0 ? (
          <g key={i}>
            <line x1={x(i)} x2={x(i)} y1={PAD.top + plotH} y2={PAD.top + plotH + 4} className={styles.axis} />
            <text x={x(i)} y={PAD.top + plotH + 16} className={styles.tickLabel} textAnchor="middle">
              {l}
            </text>
          </g>
        ) : (
          <line key={i} x1={x(i)} x2={x(i)} y1={PAD.top + plotH} y2={PAD.top + plotH + 2} className={styles.axisFaint} />
        ),
      )}
    </g>
  );
}

function YAxis({
  max,
  plotH,
  width,
  format,
}: {
  max: number;
  plotH: number;
  width: number;
  format: (n: number) => string;
}): React.ReactElement {
  const steps = [0, 0.25, 0.5, 0.75, 1];
  return (
    <g>
      {steps.map((k) => {
        const y = PAD.top + plotH - k * plotH;
        const labelled = k === 0 || k === 0.5 || k === 1;
        return (
          <g key={k}>
            {k > 0 ? (
              <line x1={PAD.left} x2={width - PAD.right} y1={y} y2={y} className={styles.grid} />
            ) : null}
            <line x1={PAD.left - 4} x2={PAD.left} y1={y} y2={y} className={styles.axis} />
            {labelled ? (
              <text x={PAD.left - 8} y={y} className={styles.tickLabel} textAnchor="end" dominantBaseline="central">
                {format(k * max)}
              </text>
            ) : null}
          </g>
        );
      })}
      <line x1={PAD.left} x2={PAD.left} y1={PAD.top} y2={PAD.top + plotH} className={styles.axis} />
    </g>
  );
}

/** Stacked bars, drawn as thick strokes rising from the axis. */
export function BarChart({
  series,
  labels,
  height = 220,
  format = (n) => Math.round(n).toString(),
  caption,
}: {
  series: readonly Series[];
  labels: readonly string[];
  height?: number;
  format?: (n: number) => string;
  caption: string;
}): React.ReactElement {
  const [ref, width] = useWidth<HTMLDivElement>();
  const n = labels.length;
  const plotW = Math.max(40, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const totals = labels.map((_, i) => series.reduce((s, se) => s + (se.values[i] ?? 0), 0));
  const max = niceMax(Math.max(0, ...totals));
  const slot = plotW / Math.max(1, n);
  const barW = Math.max(2, Math.min(10, slot * 0.5));
  const x = (i: number): number => PAD.left + slot * (i + 0.5);
  const y = (v: number): number => (v / max) * plotH;

  return (
    <div ref={ref} className={styles.chart}>
      <svg width={width} height={height} role="img" aria-label={caption} className={styles.svg}>
        <YAxis max={max} plotH={plotH} width={width} format={format} />
        <XAxis labels={labels} x={x} plotH={plotH} width={width} />
        {labels.map((l, i) => {
          let base = PAD.top + plotH;
          return (
            <g key={i}>
              <title>{`${l}: ${series.map((s) => `${s.label} ${format(s.values[i] ?? 0)}`).join(", ")}`}</title>
              {series.map((s) => {
                const v = s.values[i] ?? 0;
                if (v <= 0) return null;
                const y0 = base;
                base -= y(v);
                return (
                  <line
                    key={s.key}
                    data-draw
                    x1={x(i)}
                    x2={x(i)}
                    y1={y0}
                    y2={base + 0.5}
                    strokeWidth={barW}
                    className={toneClass(s.tone)}
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
      <Legend series={series} />
    </div>
  );
}

/** Lines through the buckets that have a reading; empty buckets are gaps, not zeros. */
export function LineChart({
  series,
  labels,
  height = 220,
  format = (n) => Math.round(n).toString(),
  caption,
}: {
  series: ReadonlyArray<Series & { dashed?: boolean }>;
  labels: readonly string[];
  height?: number;
  format?: (n: number) => string;
  caption: string;
}): React.ReactElement {
  const [ref, width] = useWidth<HTMLDivElement>();
  const n = labels.length;
  const plotW = Math.max(40, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values)));
  const slot = plotW / Math.max(1, n);
  const x = (i: number): number => PAD.left + slot * (i + 0.5);
  const y = (v: number): number => PAD.top + plotH - (v / max) * plotH;

  return (
    <div ref={ref} className={styles.chart}>
      <svg width={width} height={height} role="img" aria-label={caption} className={styles.svg}>
        <YAxis max={max} plotH={plotH} width={width} format={format} />
        <XAxis labels={labels} x={x} plotH={plotH} width={width} />
        {series.map((s) => {
          const pts = s.values
            .map((v, i) => [i, v] as const)
            .filter(([, v]) => v > 0);
          const d = pts.map(([i, v], k) => `${k === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
          return (
            <g key={s.key} className={toneClass(s.tone)}>
              {pts.length > 1 ? (
                <path d={d} data-draw className={s.dashed ? styles.lineDashed : styles.line} />
              ) : null}
              {pts.map(([i, v]) => (
                <circle key={i} cx={x(i)} cy={y(v)} r={2.5} className={styles.dot}>
                  <title>{`${labels[i] ?? ""}: ${s.label} ${format(v)}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>
      <Legend series={series} />
    </div>
  );
}

function Legend({ series }: { series: ReadonlyArray<Series & { dashed?: boolean }> }): React.ReactElement {
  return (
    <ul className={styles.legend}>
      {series.map((s) => (
        <li key={s.key}>
          <svg width="18" height="8" aria-hidden="true" className={toneClass(s.tone)}>
            <line x1="1" x2="17" y1="4" y2="4" className={s.dashed ? styles.legendDashed : styles.legendLine} />
          </svg>
          {s.label}
        </li>
      ))}
    </ul>
  );
}

/* --------------------------------------------------------- outcome mix --- */

export interface MixPart {
  key: string;
  label: string;
  value: number;
  tone: Series["tone"];
}

/** The window's outcomes as one ruled scale split by share, each part labelled. */
export function MixScale({ parts, caption }: { parts: readonly MixPart[]; caption: string }): React.ReactElement {
  const [ref, width] = useWidth<HTMLDivElement>();
  const total = parts.reduce((s, p) => s + p.value, 0);
  const h = 36;
  let at = 0;
  return (
    <div ref={ref} className={styles.chart}>
      <svg width={width} height={h} role="img" aria-label={caption} className={styles.svg}>
        {Array.from({ length: 21 }, (_, i) => (
          <line
            key={i}
            x1={(i / 20) * (width - 1) + 0.5}
            x2={(i / 20) * (width - 1) + 0.5}
            y1={i % 5 === 0 ? 22 : 26}
            y2={30}
            className={styles.axis}
          />
        ))}
        <line x1={0} x2={width} y1={30.5} y2={30.5} className={styles.axis} />
        {parts.map((p) => {
          if (p.value <= 0 || total === 0) return null;
          const x0 = (at / total) * width;
          at += p.value;
          const x1 = (at / total) * width;
          return (
            <line
              key={p.key}
              data-draw
              x1={x0}
              x2={Math.max(x0 + 2, x1 - 2)}
              y1={10}
              y2={10}
              strokeWidth={8}
              className={toneClass(p.tone)}
            >
              <title>{`${p.label}: ${p.value}`}</title>
            </line>
          );
        })}
      </svg>
      <dl className={styles.mix}>
        {parts.map((p) => (
          <div key={p.key}>
            <dt>
              <svg width="10" height="10" aria-hidden="true" className={toneClass(p.tone)}>
                <line x1="1" x2="9" y1="5" y2="5" className={styles.legendLine} strokeWidth="6" />
              </svg>
              {p.label}
            </dt>
            <dd>
              {p.value}
              <span>{total === 0 ? "" : ` · ${Math.round((p.value / total) * 100)}%`}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
