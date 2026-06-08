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
      <div className="space-y-2">
        <Button
          variant="outline"
          size="lg"
          className="w-full"
          onClick={() => router.push("/cart")}
        >
          View cart →
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="w-full"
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
      className="w-full"
      onClick={() => add(props)}
    >
      Add to cart
    </Button>
  );
}
