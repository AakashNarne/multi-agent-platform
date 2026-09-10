"use client";

import * as React from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Section } from "@/components/layout/section";
import { SectionHeader } from "@/components/layout/section-header";
import { Stack } from "@/components/layout/stack";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/api";

/**
 * Deliberately unanimated. This is one step from a payment form, where motion
 * reads as the page still loading rather than as polish.
 */
export default function CartPage(): React.ReactElement {
  const [mounted, setMounted] = React.useState(false);
  const items = useCart((s) => s.items);
  const remove = useCart((s) => s.remove);
  const subtotalCents = useCart((s) => s.subtotalCents());

  React.useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <Section rhythm="default">
      <div className="max-w-3xl">
        <SectionHeader as="h1" eyebrow="Cart" title="Your cart" />

        {!mounted ? (
          <p className="mt-10 text-sm text-muted">Loading…</p>
        ) : items.length === 0 ? (
          <Card padding="lg" className="mt-10 py-16 text-center">
            <p className="text-sm text-muted">
              Your cart is empty.{" "}
              <Link
                href="/marketplace"
                className="text-accent-text underline underline-offset-4"
              >
                Browse the marketplace
              </Link>
              .
            </p>
          </Card>
        ) : (
          <Stack gap="lg" className="mt-10">
            <Card padding="none">
              <ul className="divide-y divide-border">
                {items.map((i) => (
                  <li
                    key={i.listingId}
                    className="flex items-center justify-between gap-4 p-5"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{i.name}</div>
                      <Link
                        href={`/marketplace/${i.slug}`}
                        className="font-mono text-xs text-muted transition-colors duration-standard ease-morph hover:text-foreground"
                      >
                        /{i.slug}
                      </Link>
                    </div>
                    <div className="flex shrink-0 items-center gap-4">
                      <span className="font-mono tabular-nums">
                        {formatPrice(i.priceCents, i.currency)}
                      </span>
                      <button
                        onClick={() => remove(i.listingId)}
                        className="text-muted transition-colors duration-standard ease-morph hover:text-destructive"
                        aria-label={`Remove ${i.name} from cart`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>

            <div className="flex items-center justify-between px-5">
              <span className="font-mono text-xs uppercase tracking-wider text-muted">
                Subtotal
              </span>
              <span className="font-mono text-2xl font-bold tabular-nums">
                {formatPrice(subtotalCents)}
              </span>
            </div>

            <div className="flex justify-end">
              <Button variant="accent" size="lg" asChild>
                <Link href="/checkout">Checkout</Link>
              </Button>
            </div>
          </Stack>
        )}
      </div>
    </Section>
  );
}
