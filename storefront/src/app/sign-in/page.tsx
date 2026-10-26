import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Section } from "@/components/layout/section";

import { Eyebrow } from "@/components/layout/section-header";
import { signIn } from "../../../auth";

interface SignInPageProps {
  searchParams: Promise<{ error?: string }>;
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

export default async function SignInPage({
  searchParams,
}: SignInPageProps): Promise<React.ReactElement> {
  const { error } = await searchParams;
  const hasError = error === "credentials";

  return (
    <Section>
      <div>
        
          <Eyebrow>Account</Eyebrow>
          <h1>
            Sign in
          </h1>
          <p>
            Your licenses, marketplace purchases and creator payouts live here.
          </p>
        

        {hasError ? (
          <div
            role="alert"
          >
            Invalid email or password.
          </div>
        ) : null}

        <Card variant="raised" padding="md">
          <form action={handleSignIn}>
            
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
              <Button type="submit" size="lg" variant="accent">
                Sign in
              </Button>
            
          </form>
        </Card>
      </div>
    </Section>
  );
}
