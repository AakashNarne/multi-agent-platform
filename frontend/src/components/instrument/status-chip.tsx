import { cx } from "@/lib/css";
import type { Status } from "@/components/runs/run-status";

import styles from "./status-chip.module.css";

const WORD: Record<Status, string> = {
  idle: "Idle",
  queued: "Queued",
  running: "Running",
  ok: "Done",
  failed: "Failed",
  cancelled: "Stopped",
};

/** Status as colour + shape + word, so it never relies on colour alone. */
export function StatusChip({
  status,
  children,
  className,
}: {
  status: Status;
  children?: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <span className={cx(styles.chip, styles[status], className)} data-status={status}>
      <span className={styles.mark} aria-hidden="true" />
      {children ?? WORD[status]}
    </span>
  );
}
