import Link from "next/link";
import { redirect } from "next/navigation";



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
    <>
      <header>
        
          <Eyebrow>Admin console</Eyebrow>
          <h1>
            Platform administration
          </h1>
          <p>
            Signed in as <span>{session.email}</span>
          </p>
        
      </header>
      <nav>
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <div>{children}</div>
    </>
  );
}
