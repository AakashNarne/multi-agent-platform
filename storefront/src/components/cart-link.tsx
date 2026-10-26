"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import styles from "@/components/nav.module.css";
import { useCart } from "@/lib/cart";

export function CartLink(): React.ReactElement {
  const [mounted, setMounted] = React.useState(false);
  const count = useCart((s) => s.items.length);
  const pathname = usePathname();

  // The cart is persisted to localStorage — its contents differ between server
  // and client until we hydrate. Render a stable badge ("Cart") on the server
  // and swap in the count once mounted.
  React.useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <Link
      href="/cart"
      className={styles.link}
      aria-current={pathname === "/cart" ? "page" : undefined}
    >
      <span className={styles.label}>Cart</span>
      {mounted && count > 0 ? (
        <span className={styles.count}>
          {count}
        </span>
      ) : null}
    </Link>
  );
}
