"use client";

/**
 * A hairline rule that draws itself in when it reaches the viewport.
 *
 * Uses svg.createDrawable, which is the reason this must be constructed inside
 * the scope callback: it writes stroke-dasharray onto the geometry, and a
 * StrictMode double-mount would otherwise leave a second, unreverted set of
 * dash values behind.
 */

import { animate, onScroll, svg } from "animejs";

import { tier } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";

interface DrawRuleProps {
  className?: string;
  /** Line weight in pixels. */
  weight?: number;
}

export function DrawRule({
  className,
  weight = 1,
}: DrawRuleProps): React.ReactElement {
  const { ref } = useAnimeScope<HTMLDivElement>(
    (self) => {
      const root = self.root as HTMLElement;
      const line = root.querySelector<SVGLineElement>("line");
      if (line === null) return;

      animate(svg.createDrawable(line), {
        draw: ["0 0", "0 1"],
        ...tier("morph"),
        autoplay: onScroll({
          enter: { target: "top", container: "bottom-=40" },
          repeat: false,
        }),
      });
    },
    [],
  );

  return (
    <div ref={ref} className={className} aria-hidden>
      <svg
        width="100%"
        height={weight}
        viewBox={`0 0 100 ${weight}`}
        preserveAspectRatio="none"
        style={{ display: "block", overflow: "visible" }}
      >
        <line
          x1="0"
          y1={weight / 2}
          x2="100"
          y2={weight / 2}
          stroke="currentColor"
          strokeWidth={weight}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
