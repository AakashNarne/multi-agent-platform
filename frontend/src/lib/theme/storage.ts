/**
 * localStorage helpers that degrade to session-only defaults when storage is
 * unavailable (incognito, blocked permissions) — reads return null, writes
 * no-op, nothing throws (task F.3).
 */

export const THEME_STORAGE_KEY = "map:theme";
export const ACCENT_STORAGE_KEY = "map:accent";
export const ACCENT_SCALE_STORAGE_KEY = "map:accent-scale";
/** Phthalo Green — the product accent (styles/theme/palette.css, --accent). */
export const DEFAULT_ACCENT_HEX = "#123524";

export function storageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function storageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Session-only fallback: the in-memory React state still applies.
  }
}

export function storageRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore.
  }
}
