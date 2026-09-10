import type { ReactNode } from "react";

import { Stack } from "@/components/layout/stack";
import { cn } from "@/lib/utils";

/**
 * The small mono label above a heading.
 *
 * Four pages hand-rolled this exact `text-xs font-mono uppercase
 * tracking-wider` string, and they had drifted — some carried `text-muted`,
 * some did not. One component, one treatment.
 */
export function Eyebrow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <div
      className={cn(
        "font-mono text-xs uppercase tracking-wider text-muted",
        className,
      )}
    >
      {children}
    </div>
  );
}

interface SectionHeaderProps {
  eyebrow?: ReactNode;
  title: ReactNode;
  /** Supporting line under the title. Kept to prose measure. */
  lede?: ReactNode;
  /** Heading level. Pick for document structure, not for size. */
  as?: "h1" | "h2" | "h3";
  className?: string;
}

const SIZE: Record<NonNullable<SectionHeaderProps["as"]>, string> = {
  h1: "text-5xl md:text-7xl leading-[1.05]",
  h2: "text-4xl md:text-5xl leading-tight",
  h3: "text-2xl md:text-3xl leading-snug",
};

export function SectionHeader({
  eyebrow,
  title,
  lede,
  as = "h2",
  className,
}: SectionHeaderProps): React.ReactElement {
  const Tag = as;
  return (
    <Stack gap="sm" className={cn("max-w-2xl", className)}>
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <Tag className={cn("font-display font-bold tracking-tightest", SIZE[as])}>
        {title}
      </Tag>
      {lede ? (
        <p className="max-w-prose text-lg leading-relaxed text-muted">{lede}</p>
      ) : null}
    </Stack>
  );
}
