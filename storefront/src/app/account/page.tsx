import { redirect } from "next/navigation";

import { Section } from "@/components/layout/section";
import { Stack } from "@/components/layout/stack";
import { Eyebrow } from "@/components/layout/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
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
    <Section rhythm="default" width="wide">
      <Stack gap="sm">
        <Eyebrow>Account</Eyebrow>
        <h1 className="font-display text-4xl font-bold tracking-tightest">
          Hello, {name}.
        </h1>
        <p className="text-sm leading-relaxed text-muted">
          Signed in as <span className="font-mono">{email}</span>.
        </p>
      </Stack>

      <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Panel title="Licenses">
          {licenses.length === 0 ? (
            <p className="text-sm leading-relaxed text-muted">
              No license issued yet. Buy a Basic license on{" "}
              <a
                href="/pricing"
                className="text-accent-text underline underline-offset-4"
              >
                the pricing page
              </a>{" "}
              — your key appears here once the Stripe webhook clears.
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
                  <div className="mt-1 font-mono text-xs text-muted">{l.id}</div>
                  <div className="mt-1 text-[10px] text-muted">
                    Issued {new Date(l.issued_at).toLocaleDateString()}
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
        </Panel>

        <Panel title="Marketplace listings">
          <p className="text-sm leading-relaxed text-muted">
            {hasPro
              ? "Pro tier active — publish listings through the platform API. A web UI for managing them is coming."
              : "Upgrade to Pro to publish marketplace listings. Pro holders keep 83% of every sale."}
          </p>
        </Panel>

        <Panel title="Stripe Connect (creator payouts)">
          <p className="text-sm leading-relaxed text-muted">
            {hasPro
              ? "Connect a bank account so marketplace sales pay out to you — 83% of each sale. One-time onboarding, handled by Stripe."
              : "Pro tier required. Buy Pro first."}
          </p>
          {hasPro ? (
            <div className="mt-4">
              <ConnectOnboardingButton email={email} />
            </div>
          ) : null}
        </Panel>

        <Panel title="Session">
          <p className="text-sm leading-relaxed text-muted">
            Signed in via a NextAuth JWT in a cookie. Signing out clears it.
          </p>
          <form action={handleSignOut} className="mt-4">
            <Button type="submit" variant="outline">
              Sign out
            </Button>
          </form>
        </Panel>
      </div>

      {orders.length > 0 ? (
        <div className="mt-10">
          <Eyebrow className="mb-3">Order history</Eyebrow>
          <Card padding="none">
            <Table>
              <THead>
                <TR>
                  <TH>Order</TH>
                  <TH>Kind</TH>
                  <TH numeric>Amount</TH>
                  <TH>Status</TH>
                  <TH>Date</TH>
                </TR>
              </THead>
              <TBody>
                {orders.map((o) => (
                  <TR key={o.id}>
                    <TD className="font-mono text-xs text-muted">
                      {o.id.slice(0, 8)}
                    </TD>
                    <TD className="text-xs">{o.kind.replace(/_/g, " ")}</TD>
                    <TD numeric className="font-mono text-xs">
                      {formatPrice(o.amount_cents, o.currency)}
                    </TD>
                    <TD>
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
                    </TD>
                    <TD className="text-xs text-muted">
                      {new Date(o.created_at).toLocaleString()}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>
        </div>
      ) : null}
    </Section>
  );
}

/**
 * The dashboard tile: an eyebrow over a body. Named Panel rather than Card so
 * it cannot be mistaken for the shared Card primitive it is built on.
 */
function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <Card variant="raised" padding="md">
      <Eyebrow>{title}</Eyebrow>
      <div className="mt-3">{children}</div>
    </Card>
  );
}
