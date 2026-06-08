/**
 * Typed HTTP client. Wraps openapi-fetch so the rest of the app gets full
 * IntelliSense from the generated `paths` type — every URL, every body, every
 * response shape is checked at compile time.
 *
 * After Phase 6 the only allowed way to call the backend is through this
 * client (or the typed hooks in ./hooks.ts that wrap it).
 */

import createClient, { type Middleware } from "openapi-fetch";

import { env } from "@/lib/env";
import type { paths } from "@/lib/api/generated/schema";

const authMiddleware: Middleware = {
  async onRequest({ request }) {
    // Backend dev key. In production this is replaced with a per-install token
    // (Phase 12 licensing). Sent on every request.
    if (env.apiKey) {
      request.headers.set("Authorization", `Bearer ${env.apiKey}`);
    }
    return request;
  },
};

export const api = createClient<paths>({
  baseUrl: env.apiUrl,
});
api.use(authMiddleware);

// Plain (untyped) fetch for endpoints that aren't in the OpenAPI spec (the
// WebSocket isn't, for example) and for the few callers that need the raw
// response. Keep the surface small — prefer `api` everywhere else.
export async function rawFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (env.apiKey && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${env.apiKey}`);
  }
  return fetch(`${env.apiUrl}${path}`, { ...init, headers });
}

export function wsUrl(path: string): string {
  const u = new URL(env.apiUrl);
  u.protocol = u.protocol === "https:" ? "wss:" : "ws:";
  return `${u.origin}${path}`;
}
