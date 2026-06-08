import NextAuth from "next-auth";

import { authConfig } from "./auth.config";

// Edge middleware — uses only the edge-safe `authConfig` so it doesn't try
// to load the Credentials provider (which uses Node-only Buffer + would
// eventually call bcrypt). Gates /account.
export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  matcher: ["/account/:path*", "/sign-in"],
};
