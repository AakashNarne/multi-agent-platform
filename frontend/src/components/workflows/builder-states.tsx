import type * as React from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import styles from "./builder.module.css";

/** The builder's shape while the workflow and agents load. */
export function BuilderLoading(): React.ReactElement {
  return (
    <div className={styles.builder} aria-busy="true">
      <div className={styles.toolbar}>
        <Skeleton className={styles.skeletonTitle} />
      </div>
      <div className={styles.workspace}>
        <div className={styles.loadingCanvas}>
          <span className={styles.loadingText}>Loading workflow…</span>
        </div>
        <aside className={styles.loadingAside} data-ground="stone">
          <Skeleton className={styles.skeletonLine} />
          <Skeleton className={styles.skeletonLine} />
          <Skeleton className={styles.skeletonShort} />
        </aside>
      </div>
    </div>
  );
}

export function BuilderLoadFailed({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}): React.ReactElement {
  return (
    <div className={styles.failedLoad} role="alert">
      <h1 className={styles.failedTitle}>This workflow couldn’t be opened</h1>
      <p>
        {message}. It may have been deleted, or the local engine may be restarting.
      </p>
      <div className={styles.failedActions}>
        <Button variant="default" onClick={onRetry}>
          Try again
        </Button>
        <Button asChild>
          <Link href="/workflows">Back to workflows</Link>
        </Button>
      </div>
    </div>
  );
}
