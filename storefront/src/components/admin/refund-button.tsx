"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";

interface Props {
  orderId: string;
  status: string;
  hasPaymentIntent: boolean;
}

export function RefundButton({
  orderId,
  status,
  hasPaymentIntent,
}: Props): React.ReactElement {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  async function refund(): Promise<void> {
    setErr(null);
    const reason = window.prompt("Reason for refund?") ?? "";
    if (!window.confirm(
      hasPaymentIntent
        ? "Issue Stripe refund and mark order refunded?"
        : "No payment intent on file. Mark order refunded WITHOUT calling Stripe?",
    )) {
      return;
    }
    const res = await fetch(`/api/admin/orders/${orderId}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reason,
        stripe_refund: hasPaymentIntent,
      }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setErr(typeof body.error === "string" ? body.error : `failed (${res.status})`);
      return;
    }
    startTransition(() => router.refresh());
  }

  if (status === "refunded" || status === "failed") {
    return <span className="text-xs text-foreground/40">—</span>;
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => void refund()}
      >
        Refund
      </Button>
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}
