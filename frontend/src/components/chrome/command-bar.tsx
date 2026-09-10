"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { cn } from "@/lib/utils";
import { PreferencesDrawer } from "@/components/preferences/preferences-drawer";
import { useMotionLevel } from "@/components/preferences/motion-provider";
import { MOTION_LABELS, MOTION_LEVELS } from "@/lib/motion/level";
import { DEFAULT_THEME, THEME_LABELS } from "@/lib/theme/themes";

/**
 * The bottom edge: 24px of controls and location, the way a terminal
 * multiplexer carries its status line.
 *
 * Theme, motion and the preferences drawer moved here out of the 56px top
 * header, which existed only to restate the route name the navigation had
 * already made obvious. What replaces it is a place readout plus the shortcut
 * that opens the palette — the same information in a tenth of the height.
 */

const BUTTON =
  "flex h-6 shrink-0 items-center gap-1.5 border-l border-faint px-2.5 text-metadata transition-colors duration-motion-standard ease-morph hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring";

/**
 * Where you are, in the same words the sidebar uses. It used to render a
 * fake shell path (`~/dashboard`), which is decoration dressed as information:
 * there is no such directory, and the one word it added over the sidebar's own
 * highlight was jargon.
 */
const PLACE: Record<string, string> = {
  "/": "Home",
  "/agents": "Agents",
  "/workflows": "Workflows",
  "/activity": "Activity",
  "/automations": "Automations",
};

function routePlace(pathname: string): string {
  const exact = PLACE[pathname];
  if (exact !== undefined) return exact;
  if (pathname.startsWith("/workflows/")) return "Workflows · builder";
  return pathname.replace(/^\//, "");
}

export function CommandBar(): React.ReactElement {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const { level, setLevel } = useMotionLevel();

  // The theme label is the one thing that cannot come from the data-theme
  // attribute the pre-paint script stamps, so it waits for mount. A stale
  // label for one frame is harmless where a stale glyph would be visible —
  // the icons themselves swap on the attribute, via `dark:` variants.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const nextTheme = mounted && theme === "dark" ? DEFAULT_THEME : "dark";

  const cycleMotion = (): void => {
    const i = MOTION_LEVELS.indexOf(level);
    const next = MOTION_LEVELS[(i + 1) % MOTION_LEVELS.length];
    if (next !== undefined) setLevel(next);
  };

  return (
    <footer
      data-boot="command-bar"
      className="flex h-6 shrink-0 items-stretch border-t border-faint bg-panel font-mono text-[10px] uppercase tracking-[0.08em]"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2 px-3">
        <span className="truncate text-secondary">{routePlace(pathname)}</span>
        {/* The palette has no visible trigger anywhere else, and a shortcut
            nobody knows about is a shortcut nobody uses. */}
        <span className="shrink-0 text-metadata">
          <kbd className="font-mono">⌘K</kbd> search
        </span>
      </div>

      <button type="button" className={BUTTON} onClick={cycleMotion}>
        <span className="text-metadata">motion</span>
        <span className="text-secondary">{MOTION_LABELS[level]}</span>
      </button>

      <button
        type="button"
        className={BUTTON}
        aria-label={`Switch to ${THEME_LABELS[nextTheme]} theme`}
        onClick={() => setTheme(nextTheme)}
      >
        <span className="relative grid size-3 place-items-center" aria-hidden>
          <Moon
            className={cn(
              "absolute size-3 transition-opacity duration-motion-standard ease-morph",
              "opacity-100 dark:opacity-0",
            )}
          />
          <Sun
            className={cn(
              "absolute size-3 transition-opacity duration-motion-standard ease-morph",
              "opacity-0 dark:opacity-100",
            )}
          />
        </span>
        <span className="text-secondary">
          {mounted ? THEME_LABELS[theme === "dark" ? "dark" : DEFAULT_THEME] : ""}
        </span>
      </button>

      <PreferencesDrawer className={BUTTON} />
    </footer>
  );
}
