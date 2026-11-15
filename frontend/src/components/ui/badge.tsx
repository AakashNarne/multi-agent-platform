import * as React from "react";

import { cx } from "@/lib/css";
import styles from "./badge.module.css";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "accent" | "success" | "destructive" | "outline";
}

function Badge({ variant = "outline", className, ...props }: BadgeProps): React.ReactElement {
  return (
    <div
      className={cx(styles.badge, variant !== "outline" && styles[variant], className)}
      {...props}
    />
  );
}

export { Badge };
