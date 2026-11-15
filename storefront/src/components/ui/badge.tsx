import * as React from "react";

import styles from "./badge.module.css";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** accent reads as ok (teal), destructive as failed (rust); outline is neutral. */
  variant?: "outline" | "accent" | "destructive";
}

const VARIANT_CLASS: Record<NonNullable<BadgeProps["variant"]>, string | undefined> = {
  outline: undefined,
  accent: styles.ok,
  destructive: styles.failed,
};

export function Badge({
  variant = "outline",
  className,
  ...props
}: BadgeProps): React.ReactElement {
  const classes = [styles.badge, VARIANT_CLASS[variant], className]
    .filter(Boolean)
    .join(" ");
  return <span className={classes} {...props} />;
}
