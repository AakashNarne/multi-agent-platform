import * as React from "react";
import { Slot } from "@radix-ui/react-slot";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Accepted and ignored — the design reset removed the surface styling. */
  variant?: "flat" | "raised" | "interactive";
  /** Accepted and ignored — the design reset removed the padding scale. */
  padding?: "none" | "sm" | "md" | "lg";
  /** Render the child element instead of a div, keeping its semantics (e.g. <aside>). */
  asChild?: boolean;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ variant: _variant, padding: _padding, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "div";
    return <Comp ref={ref} {...props} />;
  },
);
Card.displayName = "Card";

export function CardTitle(
  props: React.HTMLAttributes<HTMLDivElement>,
): React.ReactElement {
  return <div {...props} />;
}

export function CardBody(
  props: React.HTMLAttributes<HTMLParagraphElement>,
): React.ReactElement {
  return <p {...props} />;
}
