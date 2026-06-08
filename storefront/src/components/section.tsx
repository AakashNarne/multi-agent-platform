import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionProps {
  children: ReactNode;
  className?: string;
  /** Adds a top border for visual rhythm between sections. */
  bordered?: boolean;
}

export function Section({
  children,
  className,
  bordered,
}: SectionProps): React.ReactElement {
  return (
    <section
      className={cn(
        "py-20 md:py-28",
        bordered ? "border-t border-foreground/10" : null,
        className,
      )}
    >
      <div className="container max-w-5xl">{children}</div>
    </section>
  );
}
