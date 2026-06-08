import Link from "next/link";

export function Footer(): React.ReactElement {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-foreground/10 py-12 mt-20">
      <div className="container max-w-5xl flex flex-col md:flex-row md:items-center md:justify-between gap-6 text-xs text-muted">
        <div>
          © {year} Multi-Agent Platform · Self-hostable · Open dependencies.
        </div>
        <nav className="flex items-center gap-6">
          <Link href="/pricing" className="hover:text-foreground">
            Pricing
          </Link>
          <Link href="/sign-in" className="hover:text-foreground">
            Sign in
          </Link>
          <Link href="/docs" className="hover:text-foreground">
            Docs
          </Link>
        </nav>
      </div>
    </footer>
  );
}
