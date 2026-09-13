import Link from "next/link";



const LINKS = [
  { href: "/marketplace", label: "Marketplace" },
  { href: "/pricing", label: "Pricing" },
  { href: "/sign-in", label: "Sign in" },
] as const;

export function Footer(): React.ReactElement {
  const year = new Date().getFullYear();

  return (
    <footer>
      
        <div>
          © {year} Multi-Agent Platform · Self-hostable · Open dependencies.
        </div>
        {/* The /docs link that used to sit here pointed at a route that does
            not exist — a live 404 in the footer of every page. There is no
            documentation site yet; when there is one, it goes back here. */}
        <nav>
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      
    </footer>
  );
}
