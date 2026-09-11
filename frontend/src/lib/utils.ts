import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge, taught this project's two custom `text-*` scales.
 *
 * WHY THIS IS NOT OPTIONAL. The type scale names steps (`text-display`,
 * `text-lede`, …) and the chart ramp names colours (`text-display-1`,
 * `text-chart-3`, …). Out of the box tailwind-merge knows neither, so it files
 * both under one `text-*` group and treats them as conflicting — and
 * `cn("text-display", "text-display-1")` silently DROPS the font size, leaving
 * a 32px route headline rendering at 16px with no error anywhere.
 *
 * That combination is not exotic: every route headline in this app is display
 * size in its identity hue, which is exactly those two classes together.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "hero",
            "display",
            "title",
            "section",
            "lede",
            "body",
            "dense",
            "label",
          ],
        },
      ],
      "text-color": [
        {
          text: [
            "accent-text",
            "metadata",
            "secondary",
            { display: ["1", "2", "3", "4", "5"] },
            { chart: ["1", "2", "3", "4", "5"] },
            { state: ["idle", "thinking", "awaiting", "running", "success", "failed"] },
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
