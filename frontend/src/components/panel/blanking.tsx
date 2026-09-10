"use client";

import { cn } from "@/lib/utils";

/**
 * The blanking plate.
 *
 * A rack with an empty bay does not show a hole; it shows a blank panel with
 * the same finish as everything around it. This is that: when a pane's content
 * is shorter than the pane, the remainder fills with the faint rule grid the
 * rest of the surface sits on, so short content reads as a finished panel with
 * room left rather than as a screen that failed to load.
 *
 * Decorative and inert — `aria-hidden`, no pointer events, and it must never
 * be given content. If something real can go in the space, put that there
 * instead; this is the last resort, not the default.
 */
export function Blanking({ className }: { className?: string }): React.ReactElement {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none min-h-6 flex-1 opacity-[0.35]",
        "[background-image:repeating-linear-gradient(to_bottom,hsl(var(--border-default))_0px,hsl(var(--border-default))_1px,transparent_1px,transparent_28px)]",
        className,
      )}
    />
  );
}
