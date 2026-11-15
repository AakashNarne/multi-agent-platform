import * as React from "react";

import { cx } from "@/lib/css";
import styles from "./field.module.css";

interface SeparatorProps extends React.HTMLAttributes<HTMLDivElement> {
  orientation?: "horizontal" | "vertical";
}

const Separator = React.forwardRef<HTMLDivElement, SeparatorProps>(
  ({ orientation = "horizontal", className, ...props }, ref) => (
    <div
      ref={ref}
      role="separator"
      aria-orientation={orientation}
      className={cx(styles.separator, className)}
      {...props}
    />
  ),
);
Separator.displayName = "Separator";

export { Separator };
