"use client";

import * as React from "react";
import Link from "next/link";


import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Section } from "@/components/layout/section";
import { SectionHeader } from "@/components/layout/section-header";

import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/api";

export default function CartPage(): React.ReactElement {
  const [mounted, setMounted] = React.useState(false);
  const items = useCart((s) => s.items);
  const remove = useCart((s) => s.remove);
  const subtotalCents = useCart((s) => s.subtotalCents());

  React.useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <Section>
      <div>
        <SectionHeader as="h1" eyebrow="Cart" title="Your cart" />

        {!mounted ? (
          <p>Loading…</p>
        ) : items.length === 0 ? (
          <Card padding="lg">
            <p>
              Your cart is empty.{" "}
              <Link
                href="/marketplace"
              >
                Browse the marketplace
              </Link>
              .
            </p>
          </Card>
        ) : (
          <>
            <Card padding="none">
              <ul>
                {items.map((i) => (
                  <li
                    key={i.listingId}
                  >
                    <div>
                      <div>{i.name}</div>
                      <Link
                        href={`/marketplace/${i.slug}`}
                      >
                        /{i.slug}
                      </Link>
                    </div>
                    <div>
                      <span>
                        {formatPrice(i.priceCents, i.currency)}
                      </span>
                      <button
                        onClick={() => remove(i.listingId)}
                        aria-label={`Remove ${i.name} from cart`}
                      >
                        
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>

            <div>
              <span>
                Subtotal
              </span>
              <span>
                {formatPrice(subtotalCents)}
              </span>
            </div>

            <div>
              <Button variant="accent" size="lg" asChild>
                <Link href="/checkout">Checkout</Link>
              </Button>
            </div>
          </>
        )}
      </div>
    </Section>
  );
}
