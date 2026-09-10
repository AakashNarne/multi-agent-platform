"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";

import {
  DEFAULT_THEME,
  THEME_COOKIE_KEY,
  THEME_COOKIE_MAX_AGE,
  isThemeName,
  type ThemeName,
} from "@/lib/theme";

/**
 * Theme toggle for the public site. Hand-rolled rather than next-themes: the
 * storefront has no theme provider and needs exactly one binary control, so the
 * dependency would buy nothing. The attribute is already stamped pre-paint by
 * the inline script in app/layout.tsx; this only flips it and records the
 * choice in the cookie both apps read.
 */
export function ThemeToggle(): React.ReactElement {
  const [theme, setThemeState] = React.useState<ThemeName>(DEFAULT_THEME);

  React.useEffect(() => {
    const stamped = document.documentElement.dataset["theme"];
    if (isThemeName(stamped)) setThemeState(stamped);
  }, []);

  const next: ThemeName = theme === "dark" ? DEFAULT_THEME : "dark";

  function toggle(): void {
    document.documentElement.dataset["theme"] = next;
    document.cookie = `${THEME_COOKIE_KEY}=${encodeURIComponent(next)}; path=/; max-age=${THEME_COOKIE_MAX_AGE}; SameSite=Lax`;
    setThemeState(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${next === "dark" ? "dark" : "graphite"} theme`}
      className="text-foreground/70 hover:text-foreground transition-colors"
    >
      {theme === "dark" ? (
        <Sun className="size-4" aria-hidden />
      ) : (
        <Moon className="size-4" aria-hidden />
      )}
    </button>
  );
}
