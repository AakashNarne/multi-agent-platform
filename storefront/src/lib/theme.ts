/**
 * Theme roster for the storefront. Deliberately a small standalone copy of
 * frontend/src/lib/theme/themes.ts — the two apps share no code, and a
 * dependency between them would only exist for eight lines of constants. Both
 * copies must agree on the names and the cookie key or the cross-app handoff
 * silently stops working; see THEME.md §Themes.
 */

export const THEME_NAMES = ["phthalo-green", "dark"] as const;

export type ThemeName = (typeof THEME_NAMES)[number];

export const DEFAULT_THEME: ThemeName = "phthalo-green";

/** Underscore, not a colon: ":" is a separator in the RFC 6265 cookie grammar. */
export const THEME_COOKIE_KEY = "map_theme";

export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isThemeName(value: string | null | undefined): value is ThemeName {
  return (
    typeof value === "string" && (THEME_NAMES as readonly string[]).includes(value)
  );
}
