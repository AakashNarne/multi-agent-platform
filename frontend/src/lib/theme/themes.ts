/**
 * The theme roster — the single source of truth for which themes exist.
 *
 * Every consumer (the provider, the pre-paint script, the header toggle, the
 * preferences drawer, the cookie sync) reads from here rather than restating
 * the names, so adding a third theme is a one-line change plus a token block
 * in styles/theme/palette.css. See THEME.md §Themes.
 */

export const THEME_NAMES = ["phthalo-green", "dark"] as const;

export type ThemeName = (typeof THEME_NAMES)[number];

export const DEFAULT_THEME: ThemeName = "phthalo-green";

/**
 * Cookie that lets the app and the storefront agree on a theme when they are
 * served from the same host. Cookies ignore the port, which localStorage does
 * not, so this is what bridges :3000 and :3001 in development. Underscored
 * rather than colon-separated because a colon is a separator in the cookie
 * grammar; the localStorage keys keep the project's "map:" prefix.
 */
export const THEME_COOKIE_KEY = "map_theme";

/** One year, in seconds. */
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isThemeName(value: string | null | undefined): value is ThemeName {
  return typeof value === "string" && (THEME_NAMES as readonly string[]).includes(value);
}

/** Human labels for the theme pickers. */
export const THEME_LABELS: Record<ThemeName, string> = {
  "phthalo-green": "Phthalo",
  dark: "Dark",
};
