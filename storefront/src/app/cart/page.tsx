"use client";

import * as React from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Section } from "@/components/section";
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
    <Section className="pt-20 pb-20">
      <div className="max-w-3xl">
        <div className="text-xs font-mono uppercase tracking-wider text-muted mb-4">
          Cart
        </div>
        <h1 className="text-4xl font-bold">Your cart</h1>

        {!mounted ? (
          <p className="mt-8 text-sm text-muted">loading…</p>
        ) : items.length === 0 ? (
          <div className="mt-10 border border-foreground/20 p-10 text-center">
            <p className="text-sm text-muted">
              Your cart is empty.{" "}
              <Link href="/marketplace" className="underline text-foreground">
                Browse the marketplace
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="mt-10">
            <ul className="border border-foreground/20 divide-y divide-foreground/10">
              {items.map((i) => (
                <li
                  key={i.listingId}
                  className="flex items-center justify-between gap-4 p-5"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{i.name}</div>
                    <Link
                      href={`/marketplace/${i.slug}`}
                      className="text-xs text-muted hover:text-foreground"
                    >
                      /{i.slug}
                    </Link>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono">
                      {formatPrice(i.priceCents, i.currency)}
                    </span>
                    <button
                      onClick={() => remove(i.listingId)}
                      className="text-muted hover:text-destructive"
                      aria-label="remove from cart"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between mt-6 px-5">
              <span className="text-xs uppercase tracking-wider text-muted">
                Subtotal
              </span>
              <span className="font-mono text-2xl font-bold">
                {formatPrice(subtotalCents)}
              </span>
            </div>

            <div className="mt-8 flex justify-end">
              <Link href="/checkout">
                <Button variant="accent" size="lg">
                  Checkout
                </Button>
              </Link>
            </div>
          </div>
        )}
      </div>
    </Section>
  );
}
