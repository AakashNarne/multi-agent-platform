import * as React from "react";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Accepted and ignored — the design reset removed the variant styling. */
  variant?: "outline" | "accent" | "destructive";
}

export function Badge({ variant: _variant, ...props }: BadgeProps): React.ReactElement {
  return <span {...props} />;
}
