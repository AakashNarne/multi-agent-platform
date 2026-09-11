"use client";

/**
 * SVG line drawing.
 *
 * `svg.createDrawable()` turns a path into a target whose `draw` property runs
 * "0 0" → "0 1", which reads as the line being drawn rather than faded in. It
 * is the single cheapest way to make a diagram feel constructed instead of
 * pasted, which is why the shell hairlines and the workflow builder's edges
 * both use it.
 *
 * Construct inside a scope's setup callback — it writes stroke-dasharray and
 * stroke-dashoffset onto the element, and only the scope reverts that.
 */

import { svg } from "animejs";

import { motionIsOff } from "@/lib/motion/tiers";

/**
 * Drawables for every path under `root` matching `selector`, or an empty array
 * when motion is collapsed — callers then leave the paths at their natural
 * fully-drawn state rather than animating to it.
 */
export function drawables(
  root: ParentNode,
  selector = "path",
): ReturnType<typeof svg.createDrawable>[] {
  if (motionIsOff()) return [];
  return [...root.querySelectorAll(selector)].map((path) =>
    svg.createDrawable(path as SVGPathElement),
  );
}

/** The from → to for a draw, to spread alongside a tier. */
export const DRAW_IN = { draw: ["0 0", "0 1"] as [string, string] };
