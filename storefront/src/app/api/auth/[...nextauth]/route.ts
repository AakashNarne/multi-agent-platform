// Re-export the NextAuth route handlers as Next.js App Router GET/POST.
// `auth.ts` lives at the project root (where NextAuth expects it), not
// under `src/`, hence the deep relative import.

import { handlers } from "../../../../../auth";

export const { GET, POST } = handlers;
