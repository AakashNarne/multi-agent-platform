import * as React from "react";

/**
 * Unstyled since the design reset. `variant` is accepted and ignored so call
 * sites are unchanged.
 */
export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "accent" | "success" | "destructive" | "outline";
}

function Badge({ variant: _variant, ...props }: BadgeProps): React.ReactElement {
  return <div {...props} />;
}

export { Badge };
