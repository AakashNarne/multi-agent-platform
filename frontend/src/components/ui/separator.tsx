import * as React from "react";

interface SeparatorProps extends React.HTMLAttributes<HTMLDivElement> {
  orientation?: "horizontal" | "vertical";
}

const Separator = React.forwardRef<HTMLDivElement, SeparatorProps>(
  ({ orientation = "horizontal", ...props }, ref) => (
    <div ref={ref} role="separator" aria-orientation={orientation} {...props} />
  ),
);
Separator.displayName = "Separator";

export { Separator };
