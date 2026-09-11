"use client";

/**
 * A display headline that assembles itself, character by character.
 *
 * One of the six signature moments (route arrival), so it is the one place a
 * route may spend `signature` time. Everything about it is deliberate:
 *
 *  - The split happens INSIDE the anime scope. A splitter mutates the DOM, and
 *    React StrictMode runs effects twice in development; a splitter the scope
 *    does not own is never reverted, so the second pass splits the spans the
 *    first pass made. See lib/motion/text.ts.
 *  - `splitHeadline` puts the original string back as an aria-label and hides
 *    the generated spans, so assistive tech reads one sentence, not 34 letters.
 *  - When motion is collapsed it does not split at all — building 34 spans to
 *    animate each for 0.001ms is pure cost with a worse accessibility tree.
 *  - Characters rise and un-blur rather than fading: a pure opacity fade at
 *    this size reads as a page that loaded slowly, not as one that arrived.
 */

import { animate, stagger } from "animejs";
import * as React from "react";

import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { motionIsOff, tier } from "@/lib/motion/tiers";
import { splitHeadline } from "@/lib/motion/text";
import { cn } from "@/lib/utils";

export function Headline({
  children,
  className,
  as: Tag = "h1",
}: {
  children: string;
  className?: string;
  as?: "h1" | "h2";
}): React.ReactElement {
  const { ref } = useAnimeScope<HTMLHeadingElement>(
    (self) => {
      if (motionIsOff()) return;
      const el = self.root as HTMLHeadingElement | undefined;
      if (el === undefined) return;

      const split = splitHeadline(el);
      if (split === null) return;

      animate(split.chars, {
        opacity: [0, 1],
        y: ["0.55em", "0em"],
        filter: ["blur(6px)", "blur(0px)"],
        delay: stagger(16),
        ...tier("signature"),
      });
    },
    [children],
  );

  return (
    <Tag
      /* KEYED ON THE TEXT, deliberately. The splitter replaces this element's
         text node with per-character spans, so the DOM no longer matches what
         React thinks it rendered — a later change to `children` reconciles
         against spans that React did not create and the headline silently
         freezes on its first value. Keying remounts the element instead, which
         also re-runs the scope and re-splits the new string. */
      key={children}
      ref={ref}
      // Characters are translated individually, so the line needs room to move
      // into without the clip that `overflow-hidden` on a tight box would give.
      className={cn("[&>span]:inline-block", className)}
    >
      {children}
    </Tag>
  );
}
