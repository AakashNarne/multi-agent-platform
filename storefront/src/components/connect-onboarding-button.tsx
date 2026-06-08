"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";

interface Props {
  email: string;
}

export function ConnectOnboardingButton({ email }: Props): React.ReactElement {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const start = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/connect/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          return_url: `${window.location.origin}/account`,
          refresh_url: `${window.location.origin}/account`,
        }),
      });
      if (!res.ok) {
        throw new Error(
          (await res.text().catch(() => "")) || `onboarding failed (${res.status})`,
        );
      }
      const data = (await res.json()) as { onboarding_url: string };
      window.location.href = data.onboarding_url;
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div>
      <Button variant="outline" size="sm" onClick={start} disabled={busy}>
        {busy ? "Starting…" : "Start Stripe Connect onboarding"}
      </Button>
      {error ? (
        <div className="text-xs text-destructive mt-2">{error}</div>
      ) : null}
    </div>
  );
}
