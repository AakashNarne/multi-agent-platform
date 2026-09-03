import Link from "next/link";

import { CartLink } from "@/components/cart-link";
import { ThemeToggle } from "@/components/theme-toggle";
import { getAdminSession } from "@/lib/admin";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/pricing", label: "Pricing" },
] as const;

export async function Nav(): Promise<React.ReactElement> {
  // getAdminSession does NOT throw and returns null for non-admins.
  // The DB stays out of this code path entirely.
  const admin = await getAdminSession();

  return (
    <header className="border-b border-foreground/10">
      <div className="container max-w-5xl flex items-center justify-between h-16">
        <Link href="/" className="font-display text-lg font-bold tracking-tightest">
          Multi-Agent Platform
        </Link>
        <nav className="flex items-center gap-6 text-sm">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="text-foreground/70 hover:text-foreground transition-colors"
            >
              {l.label}
            </Link>
          ))}
          {admin && (
            <Link
              href="/admin"
              className="text-foreground/70 hover:text-foreground transition-colors"
            >
              Admin
            </Link>
          )}
          <ThemeToggle />
          <CartLink />
          <Link
            href="/sign-in"
            className="bg-foreground text-background px-4 py-2 text-sm font-medium hover:opacity-90 transition-opacity"
          >
            Sign in
          </Link>
        </nav>
      </div>
    </header>
  );
}
