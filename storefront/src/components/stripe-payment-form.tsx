"use client";

import * as React from "react";
import {
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";

import { Button } from "@/components/ui/button";

interface Props {
  onSuccess: () => void;
  onFailure: (message: string) => void;
}

export function StripePaymentForm({
  onSuccess,
  onFailure,
}: Props): React.ReactElement {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    const { error } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
      confirmParams: {
        return_url: `${window.location.origin}/checkout/thanks`,
      },
    });
    setBusy(false);
    if (error) {
      onFailure(error.message ?? "payment failed");
      return;
    }
    onSuccess();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <PaymentElement />
      <Button
        type="submit"
        variant="accent"
        size="lg"
        className="w-full"
        disabled={!stripe || busy}
      >
        {busy ? "Charging…" : "Pay now"}
      </Button>
    </form>
  );
}
