import * as React from "react";
import { Slot } from "@radix-ui/react-slot";

import styles from "./button.module.css";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** default and accent are primary; outline is secondary; ghost and link are text. */
  variant?: "default" | "accent" | "outline" | "ghost" | "link";
  size?: "default" | "sm" | "lg";
  asChild?: boolean;
}

const VARIANT_CLASS: Record<NonNullable<ButtonProps["variant"]>, string | undefined> = {
  default: styles.primary,
  accent: styles.primary,
  outline: styles.secondary,
  ghost: styles.ghost,
  link: styles.ghost,
};

const SIZE_CLASS: Record<NonNullable<ButtonProps["size"]>, string | undefined> = {
  default: undefined,
  sm: styles.sm,
  lg: styles.lg,
};

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { variant = "default", size = "default", asChild = false, className, ...props },
    ref,
  ) => {
    const Comp = asChild ? Slot : "button";
    const classes = [
      styles.button,
      VARIANT_CLASS[variant],
      SIZE_CLASS[size],
      className,
    ]
      .filter(Boolean)
      .join(" ");
    return <Comp ref={ref} className={classes} {...props} />;
  },
);
Button.displayName = "Button";

export { Button };
