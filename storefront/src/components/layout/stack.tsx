import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Vertical rhythm via `gap`, never via margins on the children.
 *
 * Children that set their own `mt-*` are the reason spacing across this site
 * was previously unpredictable: adjacent margins collapse, nested ones double,
 * and neither is visible in the markup. A flex column with a gap has exactly
 * one number controlling the space, and it lives on the parent.
 */
export type StackGap = "xs" | "sm" | "md" | "lg" | "xl";

const GAP: Record<StackGap, string> = {
  xs: "gap-2",
  sm: "gap-4",
  md: "gap-6",
  lg: "gap-10",
  xl: "gap-16",
};

interface StackProps {
  children: ReactNode;
  gap?: StackGap;
  className?: string;
}

export function Stack({
  children,
  gap = "md",
  className,
}: StackProps): React.ReactElement {
  return <div className={cn("flex flex-col", GAP[gap], className)}>{children}</div>;
}
