import * as React from "react";
import { Slot } from "@radix-ui/react-slot";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accepted and ignored — the design reset removed the variant styling. */
  variant?: "default" | "accent" | "outline" | "ghost" | "link";
  /** Accepted and ignored — the design reset removed the size styling. */
  size?: "default" | "sm" | "lg";
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant: _variant, size: _size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button };
