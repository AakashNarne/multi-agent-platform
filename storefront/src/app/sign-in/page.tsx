import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Section } from "@/components/section";
import { signIn } from "../../../auth";

interface SignInPageProps {
  searchParams: { error?: string };
}

async function handleSignIn(formData: FormData): Promise<void> {
  "use server";
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/account",
    });
  } catch (error) {
    // NextAuth uses a sentinel error type for redirects. Re-raise it so Next
    // can complete the redirect; surface auth failures as a query param.
    if (
      typeof error === "object" &&
      error !== null &&
      "digest" in error &&
      typeof (error as { digest: unknown }).digest === "string" &&
      (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
    ) {
      throw error;
    }
    redirect("/sign-in?error=credentials");
  }
}

export default function SignInPage({
  searchParams,
}: SignInPageProps): React.ReactElement {
  const hasError = searchParams.error === "credentials";

  return (
    <Section className="pt-20 pb-20">
      <div className="max-w-sm mx-auto">
        <div className="text-xs font-mono uppercase tracking-wider text-muted mb-4">
          Account
        </div>
        <h1 className="text-3xl font-bold">Sign in</h1>
        <p className="text-sm text-muted mt-2 leading-relaxed">
          Email + password. Phase 12 wires this to the real{" "}
          <span className="font-mono">users</span> table and a proper bcrypt
          check; today any 6+ character password is accepted.
        </p>

        {hasError ? (
          <div className="mt-6 border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive">
            Invalid email or password.
          </div>
        ) : null}

        <form action={handleSignIn} className="mt-8 space-y-4">
          <div className="space-y-1">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              minLength={6}
              placeholder="••••••••"
            />
          </div>
          <Button type="submit" size="lg" variant="accent" className="w-full mt-2">
            Sign in
          </Button>
        </form>

        <p className="text-xs text-muted mt-6 leading-relaxed">
          By signing in you agree to the terms once we have any. This is a
          phase-10 stub — no real account is created.
        </p>
      </div>
    </Section>
  );
}
