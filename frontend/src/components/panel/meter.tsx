"use client";

import * as React from "react";

import styles from "@/components/panel/panel.module.css";

/** A quantity against its limit, drawn as a ruled scale with a filled bar. */
export function Meter({
  label,
  value,
  max,
  figure,
}: {
  label: React.ReactNode;
  value: number;
  max: number;
  barClassName?: string;
  figure?: React.ReactNode;
}): React.ReactElement {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={styles.meter}>
      <div className={styles.meterHead}>
        <span>{label}</span>
        <span className={styles.meterFigure}>
          {figure ?? value.toLocaleString()} of {max.toLocaleString()}
        </span>
      </div>
      <div className={styles.meterScale} aria-hidden="true">
        <span className={styles.meterFill} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
