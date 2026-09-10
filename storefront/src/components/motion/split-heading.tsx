"use client";

/**
 * A heading whose words rise into place on load, one after another.
 *
 * text.split() rewrites the heading into per-word spans, so it is constructed
 * inside the scope callback and reverted with it — created outside, StrictMode
 * would split the already-split markup a second time on remount.
 *
 * `accessible: true` keeps the original string on the element for screen
 * readers, and the split is skipped entirely when motion is off, so a reduced
 * -motion visitor gets plain, unsplit markup rather than invisible spans.
 *
 * The heading carries `data-split`, which globals.css hides pre-paint under
 * the same `data-anim` stamp `[data-reveal]` uses. Without it the heading
 * paints in its final position and then visibly jumps back to the from-state
 * when this effect runs. Every path below restores opacity — including the
 * motion-off early return — so the text can never be left invisible, and a
 * client with no JS never gets the stamp in the first place.
 */

import { animate, stagger, text } from "animejs";

import { motionIsOff, tier } from "@/lib/motion/tiers";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";

interface SplitHeadingProps {
  children: string;
  className?: string;
  as?: "h1" | "h2";
  /** Milliseconds between successive words. */
  stepMs?: number;
}

export function SplitHeading({
  children,
  className,
  as = "h2",
  stepMs = 34,
}: SplitHeadingProps): React.ReactElement {
  const { ref } = useAnimeScope<HTMLHeadingElement>(
    (self) => {
      const el = self.root as HTMLElement;

      if (motionIsOff()) {
        el.style.opacity = "1";
        return;
      }

      const split = text.split(el, {
        words: { wrap: "clip" },
        chars: false,
        accessible: true,
      });

      // The words carry the fade from here on, so the heading itself is
      // revealed before they start rather than after they finish.
      el.style.opacity = "1";

      animate(split.words, {
        y: ["100%", "0%"],
        opacity: [0, 1],
        delay: stagger(stepMs),
        ...tier("morph"),
      });
    },
    [children, stepMs],
  );

  const Tag = as;
  return (
    <Tag ref={ref} data-split className={className}>
      {children}
    </Tag>
  );
}
