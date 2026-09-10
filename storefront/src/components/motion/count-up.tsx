"use client";

/**
 * A number that counts to its value the first time it scrolls into view.
 *
 * The element renders its final value on the server, so the figure is correct
 * for crawlers, for JS-disabled clients, and for anyone with reduced motion —
 * the animation only ever rewrites text that is already there.
 */

import { animate, onScroll, utils } from "animejs";

import { tier } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";

interface CountUpProps {
  to: number;
  /** Decimal places to hold steady while counting. */
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

function format(value: number, decimals: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function CountUp({
  to,
  decimals = 0,
  prefix = "",
  suffix = "",
  className,
}: CountUpProps): React.ReactElement {
  const { ref } = useAnimeScope<HTMLSpanElement>(
    (self) => {
      const el = self.root as HTMLElement;
      const state = { value: 0 };

      animate(state, {
        value: to,
        modifier: (v: number) => utils.round(v, decimals),
        ...tier("morph"),
        onUpdate: () => {
          el.textContent = `${prefix}${format(state.value, decimals)}${suffix}`;
        },
        onComplete: () => {
          el.textContent = `${prefix}${format(to, decimals)}${suffix}`;
        },
        autoplay: onScroll({
          enter: { target: "top", container: "bottom-=60" },
          repeat: false,
        }),
      });
    },
    [to, decimals, prefix, suffix],
  );

  return (
    <span ref={ref} className={className} style={{ fontVariantNumeric: "tabular-nums" }}>
      {`${prefix}${format(to, decimals)}${suffix}`}
    </span>
  );
}
