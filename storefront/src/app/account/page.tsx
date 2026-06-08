import { redirect } from "next/navigation";

import { Section } from "@/components/section";
import { Badge } from "@/components/ui/badge";
import { ConnectOnboardingButton } from "@/components/connect-onboarding-button";
import { auth, signOut } from "../../../auth";
import { formatPrice } from "@/lib/api";

export const metadata = {
  title: "Account — Multi-Agent Platform",
};

export const dynamic = "force-dynamic";

interface OrderRow {
  id: string;
  kind: string;
  listing_id: string | null;
  license_id: string | null;
  amount_cents: number;
  currency: string;
  status: string;
  created_at: string;
}

interface LicenseRow {
  id: string;
  tier: string;
  status: string;
  issued_at: string;
  last_validated_at: string | null;
}

const apiUrl = (): string =>
  process.env.STOREFRONT_API_URL ?? "http://localhost:8000";

async function loadOrders(email: string): Promise<OrderRow[]> {
  const res = await fetch(
    `${apiUrl()}/api/v1/orders?email=${encodeURIComponent(email)}`,
    { cache: "no-store" },
  );
  if (!res.ok) return [];
  return (await res.json()) as OrderRow[];
}

async function loadLicense(id: string): Promise<LicenseRow | null> {
  const res = await fetch(`${apiUrl()}/api/v1/licenses/${id}`, {
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as LicenseRow;
}

async function handleSignOut(): Promise<void> {
  "use server";
  await signOut({ redirectTo: "/" });
}

export default async function AccountPage(): Promise<React.ReactElement> {
  const session = await auth();
  if (!session?.user?.email) {
    redirect("/sign-in");
  }
  const email = session.user.email;
  const name = session.user.name ?? email;

  const orders = await loadOrders(email);
  const licenseRows = await Promise.all(
    orders
      .filter((o) => o.license_id !== null)
      .map((o) => loadLicense(o.license_id!)),
  );
  const licenses = licenseRows.filter((l): l is LicenseRow => l !== null);
  const hasPro = licenses.some((l) => l.tier === "pro" && l.status === "active");

  return (
    <Section className="pt-20 pb-20">
      <div className="max-w-4xl">
        <div className="text-xs font-mono uppercase tracking-wider text-muted mb-4">
          Account
        </div>
        <h1 className="text-4xl font-bold">Hello, {name}.</h1>
        <p className="text-sm text-muted mt-2 leading-relaxed">
          Signed in as <span className="font-mono">{email}</span>.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-10">
          <Card title="Licenses">
            {licenses.length === 0 ? (
              <p className="text-sm text-muted leading-relaxed">
                No license issued yet. Buy a Basic license on{" "}
                <a href="/pricing" className="underline text-foreground">
                  /pricing
                </a>{" "}
                — once Stripe webhook confirms, your key shows up here.
              </p>
            ) : (
              <ul className="space-y-3">
                {licenses.map((l) => (
                  <li key={l.id}>
                    <div className="flex items-center gap-2 text-sm">
                      <Badge
                        variant={l.tier === "pro" ? "accent" : "outline"}
                        className="uppercase"
                      >
                        {l.tier}
                      </Badge>
                      <span
                        className={
                          l.status === "active"
                            ? "text-foreground"
                            : "text-destructive"
                        }
                      >
                        {l.status}
                      </span>
                    </div>
                    <div className="font-mono text-xs text-muted mt-1">{l.id}</div>
                    <div className="text-[10px] text-muted mt-1">
                      issued {new Date(l.issued_at).toLocaleDateString()}
                      {l.last_validated_at ? (
                        <>
                          {" "}
                          · last validated{" "}
                          {new Date(l.last_validated_at).toLocaleDateString()}
                        </>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Marketplace listings">
            <p className="text-sm text-muted leading-relaxed">
              {hasPro
                ? "Pro tier active — you can publish listings via the backend API. The web UI for managing listings lands in Phase 14 (admin dashboard)."
                : "Upgrade to Pro on /pricing to publish marketplace listings. Pro tier holders keep 83% on every sale."}
            </p>
          </Card>

          <Card title="Stripe Connect (creator payouts)">
            <p className="text-sm text-muted leading-relaxed">
              {hasPro
                ? "Connect your bank account so marketplace sales get paid to you (83% of each sale). One-time onboarding flow on Stripe."
                : "Pro tier required. Buy Pro on /pricing first."}
            </p>
            {hasPro ? (
              <div className="mt-4">
                <ConnectOnboardingButton email={email} />
              </div>
            ) : null}
          </Card>

          <Card title="Session">
            <div className="text-sm text-muted leading-relaxed">
              Signed in via NextAuth JWT in a cookie. Sign out clears it.
            </div>
            <form action={handleSignOut} className="mt-4">
              <button
                type="submit"
                className="border border-foreground px-4 py-2 text-sm hover:bg-foreground hover:text-background transition-colors"
              >
                Sign out
              </button>
            </form>
          </Card>
        </div>

        {orders.length > 0 ? (
          <div className="mt-10">
            <div className="text-xs font-mono uppercase tracking-wider text-muted mb-3">
              Order history
            </div>
            <div className="border border-foreground/20">
              <table className="w-full text-sm">
                <thead className="border-b border-foreground/10 text-left text-[10px] uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-4 py-2 font-medium">Order</th>
                    <th className="px-4 py-2 font-medium">Kind</th>
                    <th className="px-4 py-2 font-medium">Amount</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id} className="border-t border-foreground/10">
                      <td className="px-4 py-2 font-mono text-xs text-muted">
                        {o.id.slice(0, 8)}
                      </td>
                      <td className="px-4 py-2 text-xs">{o.kind.replace(/_/g, " ")}</td>
                      <td className="px-4 py-2 font-mono text-xs">
                        {formatPrice(o.amount_cents, o.currency)}
                      </td>
                      <td className="px-4 py-2">
                        <Badge
                          variant={
                            o.status === "paid"
                              ? "accent"
                              : o.status === "failed"
                                ? "destructive"
                                : "outline"
                          }
                        >
                          {o.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-2 text-xs text-muted">
                        {new Date(o.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </div>
    </Section>
  );
}

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="border border-foreground/20 p-5">
      <div className="text-xs font-mono uppercase tracking-wider text-muted">
        {title}
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}
