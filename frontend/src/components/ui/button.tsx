import * as React from "react";
import { Slot } from "@radix-ui/react-slot";

/**
 * Unstyled since the design reset. `variant` and `size` are accepted and
 * ignored so the ~100 call sites are unchanged; `asChild` still works.
 */
export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "outline" | "ghost" | "destructive" | "link";
  size?: "default" | "sm" | "lg" | "icon";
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
