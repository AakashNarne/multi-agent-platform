"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Elements } from "@stripe/react-stripe-js";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Section } from "@/components/layout/section";
import { Stack } from "@/components/layout/stack";
import { Eyebrow } from "@/components/layout/section-header";
import { StripePaymentForm } from "@/components/stripe-payment-form";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/api";
import { getStripe, stripeConfigured } from "@/lib/stripe";
import { stripeAppearance, themeKey } from "@/lib/stripe-appearance";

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
      <Section rhythm="default">
        <div className="max-w-md">
          <h1 className="font-display text-3xl font-bold tracking-tightest">
            Nothing to check out.
          </h1>
          <p className="mt-3 text-sm text-muted">
            <Link
              href="/marketplace"
              className="text-accent-text underline underline-offset-4"
            >
              Browse the marketplace
            </Link>{" "}
            and add a template first.
          </p>
        </div>
      </Section>
    );
  }

  return (
    // No motion on this page by design: an animated payment step reads as the
    // form still loading, which is the last thing anyone wants to see here.
    <Section rhythm="default">
      <div className="grid max-w-3xl grid-cols-1 gap-10 md:grid-cols-2">
        <div className="space-y-4">
          <Eyebrow>Checkout</Eyebrow>
          <h1 className="font-display text-3xl font-bold tracking-tightest">
            Almost there.
          </h1>

          {intents.length === 0 ? (
            <form onSubmit={startCheckout} className="space-y-4">
              <p className="text-sm text-muted leading-relaxed">
                {stripeConfigured()
                  ? "We'll collect card details next via Stripe Elements."
                  : "Stripe isn't configured in your env yet — orders will be created in 'pending' status, no charge."}
              </p>
              <Stack gap="md" className="pt-4">
                <Field id="name" label="Full name">
                  {(props) => (
                    <Input
                      {...props}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      maxLength={120}
                    />
                  )}
                </Field>
                <Field id="email" label="Email">
                  {(props) => (
                    <Input
                      {...props}
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  )}
                </Field>
              </Stack>
              {error ? (
                <div
                  role="alert"
                  className="border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
                >
                  {error}
                </div>
              ) : null}
              <Button
                type="submit"
                variant="accent"
                size="lg"
                className="mt-2 w-full"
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
            <div
              role="alert"
              className="border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              {error}
            </div>
          ) : null}
        </div>

        <Card asChild variant="raised" padding="md" className="h-fit">
          <aside>
            <Eyebrow>Order summary</Eyebrow>
            {mounted ? (
              <ul className="mt-4 divide-y divide-border">
                {items.map((i) => (
                  <li
                    key={i.listingId}
                    className="flex items-baseline justify-between gap-3 py-3 text-sm"
                  >
                    <span className="truncate">{i.name}</span>
                    <span className="shrink-0 font-mono tabular-nums">
                      {formatPrice(i.priceCents, i.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="mt-2 flex items-baseline justify-between border-t border-border pt-4">
              <Eyebrow>Total</Eyebrow>
              <span className="font-mono text-xl font-bold tabular-nums">
                {mounted ? formatPrice(subtotal) : "…"}
              </span>
            </div>
          </aside>
        </Card>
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

  // The card field lives in a cross-origin iframe and cannot read this page's
  // CSS variables, so its palette has to be resolved to concrete colours here.
  // getComputedStyle needs a document, hence the effect rather than useMemo;
  // until it runs there is no appearance and Elements is not mounted.
  const [theme, setTheme] = React.useState<string | null>(null);
  React.useEffect(() => {
    setTheme(themeKey());
    const observer = new MutationObserver(() => setTheme(themeKey()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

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
      {theme === null ? (
        <p className="text-sm text-muted">Loading payment form…</p>
      ) : (
      <Elements
        // appearance is read once at mount, so a theme flip mid-checkout needs
        // a remount to take effect. Same clientSecret, so the PaymentIntent is
        // untouched; anything already typed into the card field is cleared,
        // which is the accepted cost of not leaving it in the wrong palette.
        key={`${idx}-${theme}`}
        stripe={stripePromise}
        options={{ clientSecret: current.client_secret, appearance: stripeAppearance() }}
      >
        <StripePaymentForm
          onSuccess={() => {
            setError(null);
            setIdx((n) => n + 1);
          }}
          onFailure={(msg) => setError(msg)}
        />
      </Elements>
      )}
    </div>
  );
}
