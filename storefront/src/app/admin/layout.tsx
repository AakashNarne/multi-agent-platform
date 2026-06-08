import Link from "next/link";
import { redirect } from "next/navigation";

import { getAdminSession } from "@/lib/admin";

const TABS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/listings", label: "Listings" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/users", label: "Users" },
] as const;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}): Promise<React.ReactElement> {
  const session = await getAdminSession();
  if (!session) {
    // Not signed in, or signed in but not in ADMIN_EMAILS.
    redirect("/sign-in?next=/admin");
  }

  return (
    <div className="container max-w-6xl py-10 space-y-6">
      <header className="space-y-1">
        <p className="text-xs uppercase tracking-widest text-foreground/50">
          Admin console
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          Platform administration
        </h1>
        <p className="text-sm text-foreground/60">
          Signed in as <span className="font-mono">{session.email}</span>
        </p>
      </header>
      <nav className="flex gap-1 border-b border-foreground/10">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="px-4 py-2 text-sm text-foreground/70 hover:text-foreground border-b-2 border-transparent hover:border-foreground/30 transition-colors"
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <div>{children}</div>
    </div>
  );
}
