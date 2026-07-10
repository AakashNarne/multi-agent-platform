/**
 * Backend base-URL resolution.
 *
 * In a Tauri webview the backend runs on an OS-assigned free port chosen by the
 * Rust host (so a leftover backend from a previous session can't shadow ours).
 * We learn it once, at import, via the `get_backend_port` command and build
 * `http://127.0.0.1:<port>` (127.0.0.1, not localhost, to match the host uvicorn
 * binds to and avoid an IPv6/IPv4 mismatch).
 *
 * In a browser (`pnpm dev`) — or if the command is unavailable/misbehaves — we
 * fall back to `env.apiUrl` (NEXT_PUBLIC_API_URL, default http://localhost:8000),
 * leaving the browser dev workflow untouched.
 *
 * Consumers await `resolveApiBase()` (a cached promise) before their first
 * request, which defers every fetch until the port is known — no wrong-port
 * request can slip out. `apiBase()` gives the best-effort value synchronously
 * for the few call sites that can't await (e.g. building a WebSocket URL).
 */

import { invoke, isTauri } from "@tauri-apps/api/core";

import { env } from "@/lib/env";

let resolvedBase: string | null = null;

async function compute(): Promise<string> {
  if (!isTauri()) {
    return env.apiUrl;
  }
  try {
    const port = await invoke<number>("get_backend_port");
    if (typeof port === "number" && port > 0) {
      return `http://127.0.0.1:${port}`;
    }
    console.warn(
      `[api-url] get_backend_port returned ${String(port)}; falling back to ${env.apiUrl}`,
    );
  } catch (err) {
    console.warn(
      `[api-url] get_backend_port unavailable; falling back to ${env.apiUrl}`,
      err,
    );
  }
  return env.apiUrl;
}

// Kick resolution off once, at module load. Cached — every caller shares it.
const bootstrap: Promise<string> = compute().then((base) => {
  resolvedBase = base;
  return base;
});

/** Resolved backend base URL (no trailing slash). Awaits port resolution. */
export function resolveApiBase(): Promise<string> {
  return bootstrap;
}

/** Best-effort base URL: the resolved value if ready, else the fallback. */
export function apiBase(): string {
  return resolvedBase ?? env.apiUrl;
}
