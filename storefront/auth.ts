import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { authConfig } from "./auth.config";

// NOTE: Phase 10 ships the NextAuth wiring with an intentionally trivial
// Credentials provider — any well-formed email + password longer than 6
// chars is accepted, and the "user" returned is a stub. Phase 12 wires this
// to the real `users` table in the backend and replaces the password check
// with a bcrypt comparison against the persisted hash.

function parseCreds(
  input: Partial<Record<"email" | "password", unknown>> | undefined,
): { email: string; password: string } | null {
  if (!input) return null;
  const { email, password } = input;
  if (typeof email !== "string" || !email.includes("@") || email.length > 254) {
    return null;
  }
  if (typeof password !== "string" || password.length < 6 || password.length > 256) {
    return null;
  }
  return { email, password };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const parsed = parseCreds(credentials);
        if (!parsed) return null;
        // Phase 10 stub — replace with backend lookup + bcrypt check in 12.
        const idSuffix = Buffer.from(parsed.email).toString("hex").slice(0, 8);
        return {
          id: `stub_${idSuffix}`,
          email: parsed.email,
          name: parsed.email.split("@")[0] ?? "user",
        };
      },
    }),
  ],
});
