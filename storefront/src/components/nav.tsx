import Link from "next/link";

import { Container } from "@/components/layout/container";
import { CartLink } from "@/components/cart-link";
import { ThemeToggle } from "@/components/theme-toggle";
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
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-sm">
      <Container className="flex h-16 items-center justify-between gap-6">
        <Link
          href="/"
          className="font-display text-lg font-bold tracking-tightest transition-opacity duration-standard ease-morph hover:opacity-70"
        >
          Multi-Agent Platform
        </Link>

        <nav className="flex flex-wrap items-center justify-end gap-x-6 gap-y-2 text-sm">
          {LINKS.map((l) => (
            <NavLink key={l.href} href={l.href}>
              {l.label}
            </NavLink>
          ))}
          {admin ? <NavLink href="/admin">Admin</NavLink> : null}
          <ThemeToggle />
          <CartLink />
          {/* Was a hand-rolled anchor styled to look like the Button component;
              now it is the Button component, so the two cannot drift apart. */}
          <Button size="sm" asChild>
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </nav>
      </Container>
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
      // The underline grows from the left on hover rather than appearing all at
      // once — a transform, so it composites rather than triggering layout.
      className="group relative text-foreground/70 transition-colors duration-standard ease-morph hover:text-foreground"
    >
      {children}
      <span
        aria-hidden
        className="absolute -bottom-0.5 left-0 h-px w-full origin-left scale-x-0 bg-accent transition-transform duration-standard ease-morph group-hover:scale-x-100"
      />
    </Link>
  );
}
