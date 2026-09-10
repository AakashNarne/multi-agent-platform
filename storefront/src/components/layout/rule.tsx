import { cn } from "@/lib/utils";

/**
 * A static hairline.
 *
 * The animated counterpart is `components/motion/draw-rule.tsx`, which is a
 * client component; reach for this one wherever the line is structural rather
 * than a moment, so a server subtree stays server.
 */
export function Rule({ className }: { className?: string }): React.ReactElement {
  return <hr className={cn("border-0 border-t border-border", className)} aria-hidden />;
}
