"use client";

/**
 * A bar whose fill is tied to scroll position rather than to a clock.
 *
 * `sync` is what separates onScroll from an IntersectionObserver: the animation
 * is scrubbed by the scroll offset between its enter and leave thresholds, and
 * runs backwards when the page does. The number is a smoothing factor, not a
 * duration — 0 snaps to the scroll position, higher values lag behind it.
 */

import { animate, onScroll } from "animejs";

import { tier } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";

interface ScrubProps {
  className?: string;
  /** Scroll-follow smoothing. 0 tracks exactly; ~0.3 trails pleasantly. */
  smoothing?: number;
}

export function Scrub({
  className,
  smoothing = 0.25,
}: ScrubProps): React.ReactElement {
  const { ref } = useAnimeScope<HTMLDivElement>(
    (self) => {
      const root = self.root as HTMLElement;
      const fill = root.querySelector<HTMLElement>("[data-scrub-fill]");
      if (fill === null) return;

      animate(fill, {
        scaleX: [0, 1],
        ...tier("standard"),
        autoplay: onScroll({
          sync: smoothing,
          enter: { target: "bottom", container: "bottom" },
          leave: { target: "top", container: "top+=120" },
        }),
      });
    },
    [smoothing],
  );

  return (
    <div ref={ref} className={className}>
      <div
        data-scrub-fill
        style={{ transformOrigin: "left center", transform: "scaleX(0)" }}
        className="h-full w-full bg-accent"
      />
    </div>
  );
}
