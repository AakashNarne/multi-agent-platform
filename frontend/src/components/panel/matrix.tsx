"use client";

import * as React from "react";
import { animate } from "animejs";

import { Blanking } from "@/components/panel/blanking";
import { hueBg, type RouteHue } from "@/components/panel/route";
import { staggered } from "@/lib/motion/stagger";
import { tier } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { cn } from "@/lib/utils";

/**
 * A boolean grid — which rows hold which columns.
 *
 * The centerpiece for routes whose data has no time axis. `Instrument` answers
 * "how much, over time"; a registry has no over-time, and drawing a line
 * across a categorical axis would be a chart that lies. What a registry
 * actually has is a relation — tool × agent, trigger × workflow — and a
 * relation reads best as a grid you can scan in both directions at once.
 *
 * It also earns its space honestly: a 7×12 grid is 84 real facts in the area
 * one paragraph would occupy, which is the density this redesign is about.
 *
 * Cells stagger in on mount and whenever the relation changes, so the band is
 * in motion for exactly as long as it takes to read — and collapses to a
 * single frame at motion level "off", like everything else.
 */

export interface MatrixAxis {
  /** Stable identity, used for keys and for the cell lookup. */
  key: string;
  /** What the operator reads. Truncated in the header, never in the row. */
  label: string;
}

export function Matrix({
  hue,
  rows,
  cols,
  has,
  rowHeader,
  colHeader,
  readouts,
  trail,
  emptyLabel = "nothing to relate yet",
  className,
}: {
  hue: RouteHue;
  rows: readonly MatrixAxis[];
  cols: readonly MatrixAxis[];
  /** True when this row holds this column. */
  has: (rowKey: string, colKey: string) => boolean;
  /** Caption over the row axis, e.g. "tool". */
  rowHeader: string;
  /** Caption over the column axis, e.g. "agent". */
  colHeader: string;
  /**
   * Right-hand column of live numbers, built from `InstrumentReadout` cells. A
   * relation is content-width by design, so on a wide band there is real
   * horizontal room left over — this is what goes in it, rather than letting
   * the grid stretch or letting the space stay blank.
   */
  readouts?: React.ReactNode;
  /**
   * A per-row magnitude drawn in the column that absorbs the leftover width.
   *
   * A boolean grid says whether, never how much, and with only two or three
   * columns the spacer is most of the band. Filling it with the row's own
   * count answers the question the grid cannot and leaves nothing blank.
   */
  trail?: {
    header: string;
    of: (rowKey: string) => number;
    max: number;
  };
  emptyLabel?: string;
  className?: string;
}): React.ReactElement {
  // The relation itself is the dependency, not the array identities: both axes
  // are rebuilt by the caller on every poll, so keying on them would restart
  // the stagger continuously and the grid would never finish arriving.
  const signature = `${rows.map((r) => r.key).join(",")}|${cols
    .map((c) => c.key)
    .join(",")}`;

  const { ref } = useAnimeScope<HTMLDivElement>(
    (self) => {
      const cells = self.root?.querySelectorAll("[data-cell]");
      if (cells === undefined || cells.length === 0) return;
      animate(cells, {
        opacity: [0, 1],
        scale: [0.4, 1],
        delay: staggered(),
        ...tier("fast"),
      });
    },
    [signature],
  );

  if (rows.length === 0 || cols.length === 0) {
    return (
      <p className={cn("p-4 font-mono text-dense text-metadata", className)}>
        {emptyLabel}
      </p>
    );
  }

  const grid = (
    <div ref={ref} className="flex min-w-0 flex-1 flex-col overflow-x-auto">
      {/*
        `w-full` with a trailing spacer column, rather than a content-width
        table. Either alone is wrong: stretched, a two-column relation puts one
        cell at the far left and one at the far right and stops being scannable;
        content-width, it leaves a band-wide strip of nothing beside it. Fixed
        6rem cell columns plus one column that absorbs the remainder keeps the
        cells clustered AND the band painted to its edge.
      */}
      <table className="w-full border-collapse">
        <caption className="sr-only">
          {rowHeader} by {colHeader}
        </caption>
        <thead>
          <tr>
            <th
              scope="col"
              className="sticky left-0 z-10 border-b border-faint bg-elevated px-3 py-1.5 text-left font-mono text-label uppercase text-metadata"
            >
              {rowHeader}
            </th>
            {cols.map((c) => (
              <th
                key={c.key}
                scope="col"
                title={c.label}
                className="w-24 max-w-[6rem] border-b border-faint px-1 py-1.5 text-left font-mono text-label text-metadata"
              >
                <span className="block truncate">{c.label}</span>
              </th>
            ))}
            {trail === undefined ? (
              <th aria-hidden className="w-full border-b border-faint" />
            ) : (
              <th
                scope="col"
                className="w-full border-b border-faint px-3 py-1.5 text-right font-mono text-label uppercase text-metadata"
              >
                {trail.header}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-faint last:border-b-0">
              <th
                scope="row"
                className="sticky left-0 z-10 whitespace-nowrap bg-elevated px-3 py-1 text-left font-mono text-dense font-normal text-secondary"
              >
                {r.label}
              </th>
              {cols.map((c) => {
                const on = has(r.key, c.key);
                return (
                  <td key={c.key} className="px-1 py-1">
                    {/*
                      A filled square rather than a check or a dot: the same
                      6px-square vocabulary `StatusMark` uses, so "on" reads
                      identically everywhere in the app.
                    */}
                    <span
                      data-cell
                      aria-label={`${r.label} ${on ? "granted to" : "not granted to"} ${c.label}`}
                      className={cn(
                        "block size-2.5",
                        on ? hueBg(hue) : "bg-faint opacity-50",
                      )}
                    />
                  </td>
                );
              })}
              {trail === undefined ? (
                <td aria-hidden />
              ) : (
                <td className="px-3 py-1">
                  <TrailBar hue={hue} value={trail.of(r.key)} max={trail.max} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {/*
        A two-row relation beside a three-readout column leaves the grid side
        short. The plate finishes it the way it finishes a short pane.
      */}
      <Blanking />
    </div>
  );

  if (readouts === undefined) {
    return <div className={cn("flex min-w-0", className)}>{grid}</div>;
  }

  return (
    <div className={cn("flex min-w-0 flex-col lg:flex-row", className)}>
      {grid}
      <div className="grid shrink-0 grid-cols-2 border-t border-faint lg:w-64 lg:grid-cols-1 lg:border-l lg:border-t-0">
        {readouts}
      </div>
    </div>
  );
}

function TrailBar({
  hue,
  value,
  max,
}: {
  hue: RouteHue;
  value: number;
  max: number;
}): React.ReactElement {
  const share = max > 0 ? Math.min(100, (value / max) * 100) : 0;

  return (
    <div className="flex items-center gap-2">
      <span aria-hidden className="relative h-1.5 min-w-0 flex-1 bg-faint/30">
        <span
          className={cn(
            "absolute inset-y-0 left-0 transition-[width] duration-motion-morph ease-morph",
            hueBg(hue),
          )}
          style={{ width: `${share}%` }}
        />
      </span>
      <span className="w-8 shrink-0 text-right font-mono text-dense tabular-nums text-secondary">
        {value}
      </span>
    </div>
  );
}
