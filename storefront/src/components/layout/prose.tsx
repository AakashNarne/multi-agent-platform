import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Running text at a readable measure, with the element defaults this site
 * needs and no typography plugin.
 *
 * Deliberately narrow in scope: headings, paragraphs, lists, links and inline
 * code. Anything richer belongs in a real component rather than a descendant
 * selector nobody can find later.
 */
export function Prose({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <div
      className={cn(
        "max-w-prose text-base leading-relaxed text-muted",
        "[&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:tracking-tightest [&_h2]:text-foreground",
        "[&_h3]:mt-8 [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-foreground",
        "[&_p]:mt-4 [&_ul]:mt-4 [&_ol]:mt-4",
        "[&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-5 [&_ol]:pl-5 [&_li]:mt-1",
        "[&_strong]:font-semibold [&_strong]:text-foreground",
        "[&_a]:text-accent-text [&_a]:underline [&_a]:underline-offset-2",
        "[&_code]:bg-surface [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-sm [&_code]:text-foreground",
        className,
      )}
    >
      {children}
    </div>
  );
}
