"use client";

import * as React from "react";
import styles from "@/components/panel/panel.module.css";

/**
 * Two panes, one after the other.
 *
 * This used to be a draggable gutter with a persisted ratio, but everything it
 * produced was a `grid-template` size, so the design reset left nothing behind
 * it. The props are kept so call sites are unchanged; `storageKey`,
 * `defaultRatio`, `direction` and `label` are accepted and ignored.
 */
export function Split({
  first,
  second,
}: {
  storageKey: string;
  defaultRatio?: number;
  direction?: "horizontal" | "vertical";
  first: React.ReactNode;
  second: React.ReactNode;
  label: string;
}): React.ReactElement {
  return (
    <div className={styles.split}>
      <div className={styles.splitPane}>{first}</div>
      <div className={styles.splitPane}>{second}</div>
    </div>
  );
}
