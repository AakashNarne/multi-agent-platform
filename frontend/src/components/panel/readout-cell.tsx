"use client";

import * as React from "react";

import styles from "@/components/panel/panel.module.css";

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
    <div className={styles.cell}>
      <span className={styles.cellLabel}>{label}</span>
      <span className={styles.cellValue}>{value}</span>
      {hint !== undefined ? <span className={styles.cellHint}>{hint}</span> : null}
    </div>
  );
}
