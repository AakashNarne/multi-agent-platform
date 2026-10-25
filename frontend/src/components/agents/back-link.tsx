import * as React from "react";
import Link from "next/link";

import styles from "./agents.module.css";

/** The way back from one agent's machine view to the roster. */
export function BackLink(): React.ReactElement {
  return (
    <Link href="/agents" className={styles.back}>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        <path d="M7.5 2.5 4 6l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
      All agents
    </Link>
  );
}
