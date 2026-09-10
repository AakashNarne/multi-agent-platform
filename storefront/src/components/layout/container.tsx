import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * The one place a horizontal measure is decided.
 *
 * Every page used to hardcode `container max-w-5xl`, which meant a body
 * paragraph, a three-up grid and an admin table all sat in the same 1024px
 * column whether or not that served them. The four widths here are the whole
 * vocabulary — anything outside it is a bug, not a variant.
 */
export type ContainerWidth = "prose" | "default" | "wide" | "bleed";

const WIDTH: Record<ContainerWidth, string> = {
  /** ~68 characters of Inter at body size. Running text only. */
  prose: "max-w-[34rem]",
  /** The site's standard column. */
  default: "max-w-5xl",
  /** Grids and tables that suffocate at 1024px. */
  wide: "max-w-6xl",
  /** Full-bleed; keeps only the gutter. */
  bleed: "max-w-none",
};

interface ContainerProps {
  children: ReactNode;
  width?: ContainerWidth;
  className?: string;
}

export function Container({
  children,
  width = "default",
  className,
}: ContainerProps): React.ReactElement {
  return (
    <div className={cn("container", WIDTH[width], className)}>{children}</div>
  );
}
