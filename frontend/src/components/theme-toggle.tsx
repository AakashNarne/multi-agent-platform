"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { DEFAULT_THEME, THEME_LABELS } from "@/lib/theme/themes";

/**
 * Both icons stay mounted and cross-fade, rather than one swapping for the
 * other on a presence boundary.
 *
 * That removes two problems at once. There is no unmount to animate — nothing
 * can animate a React unmount, because the node is gone before any hook runs.
 * And because the swap is driven by the `data-theme` attribute that
 * next-themes stamps before first paint, the correct icon is showing on the
 * very first frame; the old version had to wait for a `mounted` flag and
 * flashed the wrong glyph on load.
 *
 * A CSS transition rather than a JS one, deliberately: it reads the same
 * `--motion-*` custom properties every other tier does, so it collapses with
 * the rest under reduced motion and under the user's own motion setting
 * without this component knowing either exists.
 */

const ICON =
  "absolute size-4 transition-[opacity,transform] duration-motion-standard ease-morph";

export function ThemeToggle(): React.ReactElement {
  // `theme`, not `resolvedTheme`: with enableSystem off the two are equivalent,
  // and the preferences drawer reads `theme`, so both controls stay in sync off
  // one value.
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && theme === "dark";
  const next = isDark ? DEFAULT_THEME : "dark";

  return (
    <Button
      variant="outline"
      size="icon"
      // The label is the one thing that cannot come from the attribute, so it
      // stays behind `mounted` — a stale label for one frame is harmless,
      // where a stale icon was visible.
      aria-label={`Switch to ${THEME_LABELS[next]} theme`}
      className="size-9 overflow-hidden"
      onClick={() => setTheme(next)}
    >
      <span className="relative grid size-4 place-items-center">
        <Moon
          className={`${ICON} rotate-0 opacity-100 dark:-rotate-90 dark:opacity-0`}
        />
        <Sun
          className={`${ICON} rotate-90 opacity-0 dark:rotate-0 dark:opacity-100`}
        />
      </span>
    </Button>
  );
}
