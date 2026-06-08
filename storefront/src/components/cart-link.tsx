"use client";

import * as React from "react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";

import { useCart } from "@/lib/cart";

export function CartLink(): React.ReactElement {
  const [mounted, setMounted] = React.useState(false);
  const count = useCart((s) => s.items.length);

  // The cart is persisted to localStorage — its contents differ between server
  // and client until we hydrate. Render a stable badge ("Cart") on the server
  // and swap in the count once mounted.
  React.useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <Link
      href="/cart"
      className="inline-flex items-center gap-2 text-sm text-foreground/70 hover:text-foreground transition-colors"
    >
      <ShoppingCart className="size-4" />
      <span>Cart</span>
      {mounted && count > 0 ? (
        <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 bg-accent text-accent-foreground text-[10px] font-mono">
          {count}
        </span>
      ) : null}
    </Link>
  );
}
