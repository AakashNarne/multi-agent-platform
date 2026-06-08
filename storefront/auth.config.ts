import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe NextAuth configuration. Split from the main `auth.ts` so the
 * middleware (which runs at the edge) can import it without pulling in the
 * Credentials provider's bcrypt / DB code.
 */
export const authConfig: NextAuthConfig = {
  pages: {
    signIn: "/sign-in",
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = auth?.user !== undefined;
      const path = nextUrl.pathname;
      const isProtected = path.startsWith("/account");
      if (isProtected) {
        return isLoggedIn;
      }
      // Bounce signed-in users away from the sign-in page so they don't sign
      // in twice in a row by mistake.
      if (path.startsWith("/sign-in") && isLoggedIn) {
        return Response.redirect(new URL("/account", nextUrl));
      }
      return true;
    },
  },
  // Providers are added in the runtime `auth.ts` — keeps this file edge-safe.
  providers: [],
};
