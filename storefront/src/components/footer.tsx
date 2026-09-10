import Link from "next/link";

import { Container } from "@/components/layout/container";

const LINKS = [
  { href: "/marketplace", label: "Marketplace" },
  { href: "/pricing", label: "Pricing" },
  { href: "/sign-in", label: "Sign in" },
] as const;

export function Footer(): React.ReactElement {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t border-border py-12">
      <Container className="flex flex-col gap-6 text-xs text-muted md:flex-row md:items-center md:justify-between">
        <div>
          © {year} Multi-Agent Platform · Self-hostable · Open dependencies.
        </div>
        {/* The /docs link that used to sit here pointed at a route that does
            not exist — a live 404 in the footer of every page. There is no
            documentation site yet; when there is one, it goes back here. */}
        <nav className="flex items-center gap-6">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="transition-colors duration-standard ease-morph hover:text-foreground"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </Container>
    </footer>
  );
}
