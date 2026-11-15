"use client";

import * as React from "react";

import styles from "@/components/panel/panel.module.css";

/** A label, a dotted leader, a value: the instrument's way of printing a reading. */
export function Readout({
  label,
  children,
  leader = true,
  mono = false,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  leader?: boolean;
  mono?: boolean;
}): React.ReactElement {
  return (
    <div className={styles.readout}>
      <span className={styles.readoutLabel}>{label}</span>
      {leader ? <span className={styles.readoutLeader} aria-hidden="true" /> : null}
      <span className={mono ? `${styles.readoutValue} ${styles.readoutMono}` : styles.readoutValue}>
        {children}
      </span>
    </div>
  );
}

export function ReadoutGroup({
  children,
}: {
  children: React.ReactNode;
  animateKey?: string | number | null;
}): React.ReactElement {
  return <div className={styles.readoutGroup}>{children}</div>;
}
