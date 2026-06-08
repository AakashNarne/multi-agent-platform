"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartItem {
  listingId: string;
  slug: string;
  name: string;
  priceCents: number;
  currency: string;
}

interface CartState {
  items: CartItem[];
  add: (item: CartItem) => void;
  remove: (listingId: string) => void;
  clear: () => void;
  has: (listingId: string) => boolean;
  subtotalCents: () => number;
}

/**
 * Marketplace cart. Single-quantity per listing (digital templates), persisted
 * to localStorage so the cart survives reloads. Phase 12 swaps this for a
 * server-side cart tied to the signed-in user.
 */
export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (item) =>
        set((s) =>
          s.items.some((i) => i.listingId === item.listingId)
            ? s
            : { items: [...s.items, item] },
        ),
      remove: (listingId) =>
        set((s) => ({ items: s.items.filter((i) => i.listingId !== listingId) })),
      clear: () => set({ items: [] }),
      has: (listingId) => get().items.some((i) => i.listingId === listingId),
      subtotalCents: () => get().items.reduce((n, i) => n + i.priceCents, 0),
    }),
    { name: "marketplace-cart-v1" },
  ),
);
