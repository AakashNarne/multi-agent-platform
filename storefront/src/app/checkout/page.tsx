"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Elements } from "@stripe/react-stripe-js";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Section } from "@/components/section";
import { StripePaymentForm } from "@/components/stripe-payment-form";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/api";
import { getStripe, stripeConfigured } from "@/lib/stripe";

interface PaymentIntent {
  client_secret: string;
  payment_intent_id: string;
  order_id: string;
}

export default function CheckoutPage(): React.ReactElement {
  const router = useRouter();
  const [mounted, setMounted] = React.useState(false);
  const items = useCart((s) => s.items);
  const clear = useCart((s) => s.clear);
  const subtotal = useCart((s) => s.subtotalCents());

  const [email, setEmail] = React.useState("");
  const [name, setName] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [intents, setIntents] = React.useState<PaymentIntent[]>([]);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const startCheckout = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setError(null);
    if (items.length === 0) {
      setError("Your cart is empty.");
      return;
    }
    setSubmitting(true);
    try {
      const collected: PaymentIntent[] = [];
      for (const item of items) {
        const orderRes = await fetch("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            buyer_email: email,
            buyer_name: name,
            kind: "marketplace_purchase",
            listing_id: item.listingId,
            currency: item.currency,
          }),
        });
        if (!orderRes.ok) {
          throw new Error(
            (await orderRes.text().catch(() => "")) || `order failed (${orderRes.status})`,
          );
        }
        const order = (await orderRes.json()) as { id: string };

        if (!stripeConfigured()) {
          // No Stripe key in env → keep the Phase 11 behaviour (pending order).
          collected.push({
            client_secret: "",
            payment_intent_id: "",
            order_id: order.id,
          });
          continue;
        }

        const piRes = await fetch("/api/payment-intent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order_id: order.id }),
        });
        if (!piRes.ok) {
          throw new Error(
            (await piRes.text().catch(() => "")) || `intent failed (${piRes.status})`,
          );
        }
        const pi = (await piRes.json()) as {
          client_secret: string;
          payment_intent_id: string;
        };
        collected.push({ ...pi, order_id: order.id });
      }

      if (!stripeConfigured()) {
        clear();
        router.push(
          `/checkout/thanks?ids=${collected.map((c) => c.order_id).join(",")}`,
        );
        return;
      }
      setIntents(collected);
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    }
  };

  const onAllPaid = (): void => {
    clear();
    router.push(
      `/checkout/thanks?ids=${intents.map((c) => c.order_id).join(",")}&paid=1`,
    );
  };

  if (mounted && items.length === 0 && intents.length === 0) {
    return (
      <Section className="pt-20 pb-20">
        <div className="max-w-md">
          <h1 className="text-3xl font-bold">Nothing to check out.</h1>
          <p className="text-sm text-muted mt-3">
            <Link href="/marketplace" className="underline text-foreground">
              Browse the marketplace
            </Link>{" "}
            and add a template first.
          </p>
        </div>
      </Section>
    );
  }

  return (
    <Section className="pt-20 pb-20">
      <div className="max-w-3xl grid grid-cols-1 md:grid-cols-2 gap-10">
        <div className="space-y-4">
          <div className="text-xs font-mono uppercase tracking-wider text-muted">
            Checkout
          </div>
          <h1 className="text-3xl font-bold">Almost there.</h1>

          {intents.length === 0 ? (
            <form onSubmit={startCheckout} className="space-y-4">
              <p className="text-sm text-muted leading-relaxed">
                {stripeConfigured()
                  ? "We'll collect card details next via Stripe Elements."
                  : "Stripe isn't configured in your env yet — orders will be created in 'pending' status, no charge."}
              </p>
              <div className="space-y-1 pt-4">
                <Label htmlFor="name">Full name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={120}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              {error ? (
                <div className="text-xs text-destructive border border-destructive/40 bg-destructive/10 p-3">
                  {error}
                </div>
              ) : null}
              <Button
                type="submit"
                variant="accent"
                size="lg"
                className="w-full mt-2"
                disabled={submitting}
              >
                {submitting
                  ? "Creating order…"
                  : stripeConfigured()
                    ? "Continue to payment"
                    : "Place pending order"}
              </Button>
            </form>
          ) : (
            <PaymentStep intents={intents} onAllPaid={onAllPaid} setError={setError} />
          )}

          {error && intents.length > 0 ? (
            <div className="text-xs text-destructive border border-destructive/40 bg-destructive/10 p-3">
              {error}
            </div>
          ) : null}
        </div>

        <aside className="border border-foreground/20 p-6 h-fit">
          <div className="text-xs font-mono uppercase tracking-wider text-muted">
            Order summary
          </div>
          {mounted ? (
            <ul className="mt-4 divide-y divide-foreground/10">
              {items.map((i) => (
                <li
                  key={i.listingId}
                  className="py-3 flex items-baseline justify-between text-sm gap-3"
                >
                  <span className="truncate">{i.name}</span>
                  <span className="font-mono shrink-0">
                    {formatPrice(i.priceCents, i.currency)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="border-t border-foreground/20 mt-2 pt-4 flex items-baseline justify-between">
            <span className="text-xs uppercase tracking-wider text-muted">Total</span>
            <span className="font-mono text-xl font-bold">
              {mounted ? formatPrice(subtotal) : "…"}
            </span>
          </div>
        </aside>
      </div>
    </Section>
  );
}

function PaymentStep({
  intents,
  onAllPaid,
  setError,
}: {
  intents: PaymentIntent[];
  onAllPaid: () => void;
  setError: (s: string | null) => void;
}): React.ReactElement {
  const [idx, setIdx] = React.useState(0);
  const stripePromise = React.useMemo(() => getStripe(), []);
  const done = idx >= intents.length;

  // onAllPaid clears the cart store and navigates. Calling it from the render
  // body updates another component mid-render, and StrictMode's double render
  // fired both the clear and the navigation twice.
  const onAllPaidRef = React.useRef(onAllPaid);
  onAllPaidRef.current = onAllPaid;
  React.useEffect(() => {
    if (done) onAllPaidRef.current();
  }, [done]);

  if (done) {
    return <p className="text-sm">Finalising…</p>;
  }

  const current = intents[idx];
  if (!current) return <p>—</p>;

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Payment {idx + 1} of {intents.length}.
      </p>
      <Elements
        stripe={stripePromise}
        options={{ clientSecret: current.client_secret }}
      >
        <StripePaymentForm
          onSuccess={() => {
            setError(null);
            setIdx((n) => n + 1);
          }}
          onFailure={(msg) => setError(msg)}
        />
      </Elements>
    </div>
  );
}
