"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { useTheme } from "next-themes";

import { cn } from "@/lib/utils";
import {
  DEFAULT_THEME,
  THEME_LABELS,
  THEME_NAMES,
  type ThemeName,
} from "@/lib/theme/themes";

/**
 * Preview colours for each theme, as literals rather than tokens.
 *
 * This is the one place a hard-coded colour is correct: a swatch has to show
 * the theme you are *not* in, and every token on the page resolves to the theme
 * you *are* in. Values mirror --bg-canvas / --accent / --text-primary in
 * styles/theme/palette.css and must be updated alongside them.
 */
const PREVIEWS: Record<
  ThemeName,
  { canvas: string; accent: string; ink: string }
> = {
  graphite: { canvas: "#efeae6", accent: "#3568de", ink: "#28241f" },
  dark: { canvas: "#181411", accent: "#3568de", ink: "#e3ded9" },
};

/**
 * Theme picker. A radiogroup rather than Tabs: the Radix Tabs primitive wants
 * an associated content panel, which a theme choice doesn't have.
 *
 * Each option is a preview swatch following the same shape as the accent
 * swatches (size-8 round button, self-coloured selection ring, opacity-toggled
 * check) so the two controls in this drawer read as one family.
 */
export function ModeSelector(): React.ReactElement {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const current = mounted ? (theme ?? DEFAULT_THEME) : DEFAULT_THEME;

  return (
    <div role="radiogroup" aria-label="Theme" className="flex gap-3">
      {THEME_NAMES.map((name) => {
        const active = current === name;
        const preview = PREVIEWS[name];
        return (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(name)}
            className={cn(
              "flex flex-1 items-center gap-2.5 border border-faint bg-panel p-1 pr-3.5",
              "text-xs font-medium transition-colors duration-150 ease-out",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active ? "text-foreground" : "text-muted hover:text-foreground",
            )}
          >
            <span
              className={cn(
                "relative grid size-8 shrink-0 place-items-center border border-faint",
                active &&
                  "ring-2 ring-offset-2 ring-offset-panel ring-[color:var(--swatch)]",
              )}
              style={
                {
                  backgroundColor: preview.canvas,
                  "--swatch": preview.accent,
                } as React.CSSProperties
              }
              aria-hidden
            >
              {/* Accent dot: what the theme's chrome actually looks like. */}
              <span
                className="absolute bottom-1 right-1 size-2 "
                style={{ backgroundColor: preview.accent }}
              />
              <Check
                strokeWidth={3}
                className={cn(
                  "size-3.5 transition-opacity duration-150",
                  active ? "opacity-100" : "opacity-0",
                )}
                style={{ color: preview.ink }}
              />
            </span>
            {THEME_LABELS[name]}
          </button>
        );
      })}
    </div>
  );
}
