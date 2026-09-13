"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useCart, type CartItem } from "@/lib/cart";

type Props = CartItem;

export function AddToCartButton(props: Props): React.ReactElement {
  const router = useRouter();
  const inCart = useCart((s) => s.has(props.listingId));
  const add = useCart((s) => s.add);
  const remove = useCart((s) => s.remove);

  if (inCart) {
    return (
      <div>
        <Button
          variant="outline"
          size="lg"
          onClick={() => router.push("/cart")}
        >
          View cart →
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => remove(props.listingId)}
        >
          Remove from cart
        </Button>
      </div>
    );
  }

  return (
    <Button
      variant="accent"
      size="lg"
      onClick={() => add(props)}
    >
      Add to cart
    </Button>
  );
}
