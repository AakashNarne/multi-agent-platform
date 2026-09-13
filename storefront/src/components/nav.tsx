import Link from "next/link";


import { CartLink } from "@/components/cart-link";

import { Button } from "@/components/ui/button";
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
    // sticky rather than fixed: the header keeps its place in flow, so no page
    // needs a compensating top offset. The blur only pays off once something
    // has scrolled under it, which is the whole reason it is here.
    <header>
      
        <Link
          href="/"
        >
          Multi-Agent Platform
        </Link>

        <nav>
          {LINKS.map((l) => (
            <NavLink key={l.href} href={l.href}>
              {l.label}
            </NavLink>
          ))}
          {admin ? <NavLink href="/admin">Admin</NavLink> : null}
          
          <CartLink />
          {/* Was a hand-rolled anchor styled to look like the Button component;
              now it is the Button component, so the two cannot drift apart. */}
          <Button size="sm" asChild>
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </nav>
      
    </header>
  );
}

function NavLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <Link
      href={href}
    >
      {children}
      <span
        aria-hidden
      />
    </Link>
  );
}
