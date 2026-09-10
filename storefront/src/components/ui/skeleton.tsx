import { cn } from "@/lib/utils";

/**
 * Loading placeholder.
 *
 * The pulse is a CSS animation rather than an anime.js one: it has no start
 * and no end, so there is nothing for a scope to own, and it must keep running
 * while the JS bundle is still arriving. `motion-reduce:animate-none` is the
 * one branch — an indefinite pulse is the exact thing reduced-motion users ask
 * to be spared.
 */
export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return (
    <div
      aria-hidden
      className={cn("animate-pulse bg-foreground/10 motion-reduce:animate-none", className)}
      {...props}
    />
  );
}
