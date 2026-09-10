/**
 * Theme roster for the storefront. Deliberately a small standalone copy of
 * frontend/src/lib/theme/themes.ts — the two apps share no code, and a
 * dependency between them would only exist for eight lines of constants. Both
 * copies must agree on the names and the cookie key or the cross-app handoff
 * silently stops working; see THEME.md §Themes.
 *
 * The underscore in the cookie key is deliberate: ":" is a separator in the
 * RFC 6265 cookie grammar.
 *
 * The block below is GENERATED from design/tokens.json, which is what keeps
 * this copy and the frontend's in agreement. Edit design/tokens.json and run
 * `node design/build-tokens.mjs`; `node design/check-tokens.mjs` fails the
 * build if they drift.
 */

// @tokens:begin roster
export const THEME_NAMES = ["graphite", "dark"] as const;

export type ThemeName = (typeof THEME_NAMES)[number];

export const DEFAULT_THEME: ThemeName = "graphite";

export const THEME_COOKIE_KEY = "map_theme";

export const THEME_COOKIE_MAX_AGE = 31536000;
// @tokens:end roster

export function isThemeName(value: string | null | undefined): value is ThemeName {
  return (
    typeof value === "string" && (THEME_NAMES as readonly string[]).includes(value)
  );
}
