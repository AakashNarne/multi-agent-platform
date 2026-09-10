import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * A bounded surface.
 *
 * `flat` is the default on purpose: this identity is hairline-led, and a page
 * of raised panels is the look we are deliberately not building. Reach for
 * `raised` when a card must separate from a busy ground, and `interactive`
 * only when the whole card is a link or button.
 */
const cardVariants = cva("border border-border", {
  variants: {
    variant: {
      flat: "bg-transparent",
      raised: "bg-surface",
      interactive:
        "bg-surface transition-colors duration-standard ease-morph hover:border-foreground/30 focus-within:border-foreground/30",
    },
    padding: {
      none: "",
      sm: "p-4",
      md: "p-6",
      lg: "p-8",
    },
  },
  defaultVariants: { variant: "flat", padding: "md" },
});

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {
  /** Render the child element instead of a div, keeping its semantics (e.g. <aside>). */
  asChild?: boolean;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, padding, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "div";
    return (
      <Comp ref={ref} className={cn(cardVariants({ variant, padding }), className)} {...props} />
    );
  },
);
Card.displayName = "Card";

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return <div className={cn("font-display text-lg font-semibold tracking-tightest", className)} {...props} />;
}

export function CardBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>): React.ReactElement {
  return <p className={cn("text-sm leading-relaxed text-muted", className)} {...props} />;
}
