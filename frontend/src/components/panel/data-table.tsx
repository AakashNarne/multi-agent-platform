"use client";

import * as React from "react";
import styles from "@/components/panel/panel.module.css";

/**
 * The dense table the app lists things in. Structure, selection and keyboard
 * activation only — the hairlines, sticky header, fixed layout, tabular
 * figures and row-arrival stagger were visual and were removed in the design
 * reset.
 */

export interface Column<T> {
  /** Stable key. Also the default header text when `header` is omitted. */
  key: string;
  header?: React.ReactNode;
  /** Accepted and ignored; column sizing is browser-default now. */
  width?: string;
  /** Accepted and ignored. */
  align?: "left" | "right";
  /** Accepted and ignored. */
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
  label,
}: {
  columns: ReadonlyArray<Column<T>>;
  rows: readonly T[];
  rowKey: (row: T) => string;
  /** Makes rows activatable. Omit for a pure reference table. */
  onSelect?: (row: T) => void;
  selectedKey?: string | null;
  empty?: React.ReactNode;
  label: string;
}): React.ReactElement {
  if (rows.length === 0) {
    return <div className={styles.empty}>{empty ?? "Nothing here yet."}</div>;
  }

  return (
    <table aria-label={label} className={styles.table}>
      <thead>
        <tr>
          {columns.map((c) => (
            <th
              key={c.key}
              scope="col"
              style={c.width ? { width: c.width } : undefined}
              className={c.align === "right" || c.numeric ? styles.right : undefined}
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
              className={styles.row}
              aria-selected={onSelect ? selected : undefined}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={[c.align === "right" || c.numeric ? styles.right : "", c.numeric ? styles.numeric : ""].join(" ").trim() || undefined}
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
