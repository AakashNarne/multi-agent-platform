/**
 * The theme roster — the single source of truth for which themes exist.
 *
 * Every consumer (the provider, the pre-paint script, the header toggle, the
 * preferences drawer, the cookie sync) reads from here rather than restating
 * the names, so adding a third theme is a one-line change plus a token block
 * in styles/theme/palette.css. See THEME.md §Themes.
 *
 * THEME_COOKIE_KEY lets the app and the storefront agree on a theme when they
 * are served from the same host. Cookies ignore the port, which localStorage
 * does not, so this is what bridges :3000 and :3001 in development.
 * Underscored rather than colon-separated because a colon is a separator in
 * the RFC 6265 cookie grammar; the localStorage keys keep the "map:" prefix.
 *
 * The block below is GENERATED from design/tokens.json — storefront/src/lib/
 * theme.ts carries the same constants, and they fail silently when they
 * disagree. Edit design/tokens.json and run `node design/build-tokens.mjs`.
 */

// @tokens:begin roster
export const THEME_NAMES = ["graphite", "dark"] as const;

export type ThemeName = (typeof THEME_NAMES)[number];

export const DEFAULT_THEME: ThemeName = "graphite";

export const THEME_COOKIE_KEY = "map_theme";

/** One year, in seconds. */
export const THEME_COOKIE_MAX_AGE = 31536000;

/** Human labels for the theme pickers. */
export const THEME_LABELS: Record<ThemeName, string> = {
  graphite: "Graphite",
  dark: "Dark",
};
// @tokens:end roster

export function isThemeName(
  value: string | null | undefined,
): value is ThemeName {
  return (
    typeof value === "string" &&
    (THEME_NAMES as readonly string[]).includes(value)
  );
}
