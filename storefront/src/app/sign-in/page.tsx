import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Section } from "@/components/layout/section";
import { Stack } from "@/components/layout/stack";
import { Eyebrow } from "@/components/layout/section-header";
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
    <Section rhythm="default">
      <div className="mx-auto max-w-sm">
        <Stack gap="sm">
          <Eyebrow>Account</Eyebrow>
          <h1 className="font-display text-3xl font-bold tracking-tightest">
            Sign in
          </h1>
          <p className="text-sm leading-relaxed text-muted">
            Your licenses, marketplace purchases and creator payouts live here.
          </p>
        </Stack>

        {hasError ? (
          <div
            role="alert"
            className="mt-6 border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive"
          >
            Invalid email or password.
          </div>
        ) : null}

        <Card variant="raised" padding="md" className="mt-8">
          <form action={handleSignIn}>
            <Stack gap="md">
              <Field id="email" label="Email">
                {(props) => (
                  <Input
                    {...props}
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                  />
                )}
              </Field>
              <Field id="password" label="Password">
                {(props) => (
                  <Input
                    {...props}
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    minLength={6}
                    placeholder="••••••••"
                  />
                )}
              </Field>
              <Button type="submit" size="lg" variant="accent" className="w-full">
                Sign in
              </Button>
            </Stack>
          </form>
        </Card>
      </div>
    </Section>
  );
}
