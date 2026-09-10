"use client";

import * as React from "react";
import { utils } from "animejs";

import { rowsIn } from "@/lib/motion/sequences";
import { motionIsOff } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { useIsomorphicLayoutEffect } from "@/lib/motion/use-isomorphic-layout-effect";
import { cn } from "@/lib/utils";

/**
 * The dense table the whole app lists things in.
 *
 * Rules it enforces so that no call site has to remember them:
 *
 *   - Hairline row separators, never zebra striping. Alternating backgrounds
 *     are a workaround for rows that are too tall to track across; at this
 *     density a 1px rule does the job without adding a second surface colour.
 *   - `tabular-nums` on every numeric column, so digits sit in fixed advance
 *     widths and a column of counts can be read as a bar chart.
 *   - A sticky header, because a list that scrolls under an off-screen header
 *     is a list you have to scroll back up to interpret.
 *   - `table-fixed`, so a column's declared width is the width it gets and
 *     an overlong cell truncates instead of pushing the table wider than
 *     its pane and handing the pane a horizontal scrollbar.
 *   - Row selection is a background step plus a 2px accent edge, not a tint
 *     of the accent across the whole row: an accent wash under mono text is
 *     the first thing to fail a contrast check on the bone theme.
 *   - Rows arrive in sequence (lib/motion/sequences.ts#rowsIn). This fires on
 *     mount and when the table goes from empty to populated — NOT on every
 *     data refresh, because several of these tables poll and re-staggering
 *     thirty rows every few seconds reads as a fault, not as polish.
 */

export interface Column<T> {
  /** Stable key. Also the default header text when `header` is omitted. */
  key: string;
  header?: React.ReactNode;
  /** Fixed track for this column; anything omitted shares what is left. */
  width?: string;
  align?: "left" | "right";
  /** Renders numeric columns in the mono face with tabular figures. */
  numeric?: boolean;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onSelect,
  selectedKey,
  empty,
  className,
  label,
}: {
  columns: ReadonlyArray<Column<T>>;
  rows: readonly T[];
  rowKey: (row: T) => string;
  /** Makes rows activatable. Omit for a pure reference table. */
  onSelect?: (row: T) => void;
  selectedKey?: string | null;
  empty?: React.ReactNode;
  className?: string;
  label: string;
}): React.ReactElement {
  const isEmpty = rows.length === 0;

  const { ref } = useAnimeScope<HTMLTableElement>(
    (self) => {
      const root = self.root as HTMLElement | null;
      if (root === null || motionIsOff()) return;
      const bodyRows = root.querySelectorAll("tbody > tr");
      if (bodyRows.length > 0) rowsIn(bodyRows);
    },
    [isEmpty],
  );

  // Zeroed before paint rather than by the animation's own first frame: the
  // scope runs in a passive effect, which is one painted frame too late and
  // shows the whole table at full opacity before it staggers.
  //
  // Two conditions on it, both about never leaving a table invisible. The
  // entrance is driven by requestAnimationFrame, which a hidden tab does not
  // tick — zeroing there would hide the rows until the tab came back. And the
  // cleanup clears the inline value, because the zeroing happens outside the
  // anime scope and so is not covered by its revert.
  useIsomorphicLayoutEffect(() => {
    const root = ref.current;
    if (root === null || motionIsOff() || document.hidden) return;
    const bodyRows = root.querySelectorAll("tbody > tr");
    utils.set(bodyRows, { opacity: 0 });
    return () => {
      utils.set(bodyRows, { opacity: 1 });
    };
  }, [isEmpty, ref]);

  if (isEmpty) {
    return (
      <div className="p-6 text-center font-mono text-[11px] uppercase tracking-[0.08em] text-metadata">
        {empty ?? "no rows"}
      </div>
    );
  }

  return (
    <table
      ref={ref}
      aria-label={label}
      className={cn("w-full table-fixed border-collapse text-[11px]", className)}
    >
      <colgroup>
        {columns.map((c) => (
          <col key={c.key} style={c.width ? { width: c.width } : undefined} />
        ))}
      </colgroup>
      <thead className="sticky top-0 z-10">
        <tr>
          {columns.map((c) => (
            <th
              key={c.key}
              scope="col"
              className={cn(
                "border-b border-faint bg-panel px-2.5 py-1.5 font-mono text-[10px] font-normal uppercase tracking-[0.1em] text-metadata",
                c.align === "right" ? "text-right" : "text-left",
              )}
            >
              {c.header ?? c.key}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const key = rowKey(row);
          const selected = selectedKey === key;
          return (
            <tr
              key={key}
              onClick={onSelect ? () => onSelect(row) : undefined}
              onKeyDown={
                onSelect
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelect(row);
                      }
                    }
                  : undefined
              }
              tabIndex={onSelect ? 0 : undefined}
              aria-selected={onSelect ? selected : undefined}
              className={cn(
                "border-b border-faint/60 transition-colors duration-motion-standard ease-morph",
                onSelect &&
                  "cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring",
                selected
                  ? "bg-hover [box-shadow:inset_2px_0_0_0_hsl(var(--accent))]"
                  : onSelect
                    ? "hover:bg-hover/60 hover:[box-shadow:inset_2px_0_0_0_hsl(var(--accent)/0.55)]"
                    : "",
              )}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cn(
                    "truncate px-2.5 py-1.5 align-middle",
                    c.align === "right" ? "text-right" : "text-left",
                    c.numeric && "font-mono tabular-nums",
                  )}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
