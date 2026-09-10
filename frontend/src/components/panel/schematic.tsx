"use client";

import * as React from "react";
import { animate, createDrawable } from "animejs";

import { hueText, type RouteHue } from "@/components/panel/route";
import { motionIsOff, tier } from "@/lib/motion/tiers";
import { staggered } from "@/lib/motion/stagger";
import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { cn } from "@/lib/utils";

/**
 * What this thing does, drawn once, for the install that has never run
 * anything.
 *
 * The instrument is the centrepiece everywhere else, and it is deliberately
 * honest: with no runs it draws an empty window with labelled hours and says so
 * in words. That is the right answer for a quiet day on a working install and
 * the wrong answer on the very first launch, where a correctly-empty chart
 * tells a new owner nothing about what they bought. So the first launch gets
 * this instead — the one diagram in the app, showing the actual shape of the
 * product: you ask an agent for something, it uses tools to go get it, you get
 * an answer back.
 *
 * Hand-authored SVG rather than a generated image: it is four paths and three
 * labels, it inherits the route's hue and the theme's foreground, it scales to
 * any width, and it costs nothing to ship.
 *
 * It draws itself in on mount via `createDrawable`, which is the one moment in
 * the app where the drawing IS the explanation — the eye follows the request
 * along the wire in the order the system actually works. Skipped whole when
 * motion is off; the finished diagram is what is authored in the markup, so
 * nothing here is invisible without JS.
 */

interface Station {
  /** Centre of the node, in the 480×140 viewBox. */
  x: number;
  label: string;
  hint: string;
}

const STATIONS: readonly Station[] = [
  { x: 70, label: "You", hint: "ask for something" },
  { x: 240, label: "Agent", hint: "picks the tools" },
  { x: 410, label: "Answer", hint: "comes back here" },
];

export function Schematic({
  hue,
  className,
}: {
  hue: RouteHue;
  className?: string;
}): React.ReactElement {
  const scope = useAnimeScope<HTMLDivElement>((self) => {
    if (motionIsOff()) return;
    const root = self.root;
    if (root === null || root === undefined) return;
    if (!(root instanceof HTMLElement)) return;

    const wires = root.querySelectorAll<SVGPathElement>("[data-wire]");
    if (wires.length === 0) return;

    const drawables = [...wires].map((wire) => createDrawable(wire));
    animate(drawables, {
      draw: ["0 0", "0 1"],
      delay: staggered(),
      ...tier("morph"),
    });

    animate(root.querySelectorAll("[data-station]"), {
      opacity: [0, 1],
      scale: [0.94, 1],
      delay: staggered(),
      ...tier("standard"),
    });
  }, [hue]);

  return (
    <div ref={scope.ref} className={cn("px-5 py-6", className)}>
      <svg
        viewBox="0 0 480 140"
        role="img"
        aria-label="You ask an agent for something, the agent uses its tools, and the answer comes back to you."
        className="mx-auto h-auto w-full max-w-[34rem]"
      >
        {/* The wire. Two segments so the request and the reply draw in order. */}
        <path
          data-wire
          d="M 96 62 L 214 62"
          fill="none"
          strokeWidth="1.5"
          className={cn("stroke-current", hueText(hue))}
        />
        <path
          data-wire
          d="M 266 62 L 384 62"
          fill="none"
          strokeWidth="1.5"
          className={cn("stroke-current", hueText(hue))}
        />
        {/* The tools the middle station reaches for, drawn as three stubs
            dropping out of it — this is the part of the product that has no
            equivalent in a chat window, so it gets its own geometry. */}
        <path
          data-wire
          d="M 240 88 L 240 98 M 200 98 L 280 98 M 200 98 L 200 108 M 240 98 L 240 108 M 280 98 L 280 108"
          fill="none"
          strokeWidth="1.5"
          className="stroke-faint"
        />
        {[200, 240, 280].map((x) => (
          <rect
            key={x}
            data-station
            x={x - 3}
            y={108}
            width={6}
            height={6}
            className="fill-metadata"
          />
        ))}

        {STATIONS.map((station, index) => (
          <g key={station.label} data-station>
            <rect
              x={station.x - 44}
              y={36}
              width={88}
              height={52}
              rx={10}
              className={cn(
                "fill-elevated stroke-faint",
                index === 1 && "stroke-current",
                index === 1 && hueText(hue),
              )}
              strokeWidth="1.5"
            />
            <text
              x={station.x}
              y={60}
              textAnchor="middle"
              className="fill-foreground text-[13px]"
            >
              {station.label}
            </text>
            <text
              x={station.x}
              y={76}
              textAnchor="middle"
              className="fill-metadata text-[10px]"
            >
              {station.hint}
            </text>
          </g>
        ))}

        <text
          x={240}
          y={124}
          textAnchor="middle"
          className="fill-metadata font-mono text-[10px] uppercase tracking-[0.08em]"
        >
          tools · search, files, code
        </text>
      </svg>
    </div>
  );
}
