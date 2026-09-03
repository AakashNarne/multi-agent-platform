"use client";

import * as React from "react";
import { useTheme } from "next-themes";

import {
  THEME_COOKIE_KEY,
  THEME_COOKIE_MAX_AGE,
  isThemeName,
} from "@/lib/theme/themes";

/**
 * Mirrors the active theme into a host-scoped cookie so the storefront and the
 * app resolve to the same theme when they share a host (both localhost ports in
 * development). Renders nothing.
 *
 * Deliberately one-directional after mount: the pre-paint script in layout.tsx
 * is what reads the cookie, and it only does so when this origin has no stored
 * choice of its own. A choice made here therefore always wins over the cookie
 * on this origin, and never silently overwrites a later choice made elsewhere.
 *
 * Worth stating plainly: in production these two apps are on different hosts by
 * design — the storefront is public, the app runs on the customer's machine —
 * so no cookie can span them and each remembers its own theme.
 */
export function ThemeCookieSync(): null {
  const { theme } = useTheme();

  React.useEffect(() => {
    if (!isThemeName(theme)) return;
    document.cookie = `${THEME_COOKIE_KEY}=${encodeURIComponent(theme)}; path=/; max-age=${THEME_COOKIE_MAX_AGE}; SameSite=Lax`;
  }, [theme]);

  return null;
}
