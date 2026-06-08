/**
 * Runtime env validation. Browser-side values must be prefixed NEXT_PUBLIC_.
 *
 * `apiUrl` defaults to localhost:8000 — required-style behaviour with a
 * sensible default so the UI never blanks on a missing env var.
 * `apiKey` defaults to empty string — the auth middleware skips the
 * Authorization header when it's empty, so a missing key produces a 401
 * from the backend rather than a hard crash here on module load.
 */

function readPublic(name: string, fallback: string): string {
  const value = process.env[name];
  return value && value.length > 0 ? value : fallback;
}

export const env = {
  apiUrl: readPublic("NEXT_PUBLIC_API_URL", "http://localhost:8000"),
  apiKey: readPublic("NEXT_PUBLIC_API_KEY", ""),
} as const;
