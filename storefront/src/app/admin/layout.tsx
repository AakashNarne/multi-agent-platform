import Link from "next/link";
import { redirect } from "next/navigation";

import { Container } from "@/components/layout/container";
import { Stack } from "@/components/layout/stack";
import { Eyebrow } from "@/components/layout/section-header";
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
    <Container width="wide" className="space-y-6 py-12">
      <header>
        <Stack gap="xs">
          <Eyebrow>Admin console</Eyebrow>
          <h1 className="font-display text-3xl font-bold tracking-tightest">
            Platform administration
          </h1>
          <p className="text-sm text-muted">
            Signed in as <span className="font-mono">{session.email}</span>
          </p>
        </Stack>
      </header>
      <nav className="flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="border-b-2 border-transparent px-4 py-2 text-sm text-foreground/70 transition-colors duration-standard ease-morph hover:border-foreground/30 hover:text-foreground"
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <div>{children}</div>
    </Container>
  );
}
