import type { ReactNode } from "react";

import { Container, type ContainerWidth } from "@/components/layout/container";
import { cn } from "@/lib/utils";

/**
 * A band of the page: vertical rhythm, an optional top rule, and a measure.
 *
 * `bordered` is kept from the original implementation so the nine existing
 * call sites did not have to change in the same pass that introduced this
 * file; it is now a thin alias for `rule`, which is the name to use.
 */
export type SectionRhythm = "tight" | "default" | "loose";

const RHYTHM: Record<SectionRhythm, string> = {
  tight: "py-12 md:py-16",
  default: "py-20 md:py-28",
  loose: "py-28 md:py-40",
};

interface SectionProps {
  children: ReactNode;
  className?: string;
  /** Vertical padding above and below. */
  rhythm?: SectionRhythm;
  /** Hairline along the top edge, separating this band from the last. */
  rule?: boolean;
  /** Horizontal measure. See Container. */
  width?: ContainerWidth;
  /** @deprecated Alias for `rule`. */
  bordered?: boolean;
}

export function Section({
  children,
  className,
  rhythm = "default",
  rule,
  width = "default",
  bordered,
}: SectionProps): React.ReactElement {
  return (
    <section
      className={cn(RHYTHM[rhythm], (rule ?? bordered) ? "border-t border-border" : null, className)}
    >
      <Container width={width}>{children}</Container>
    </section>
  );
}
