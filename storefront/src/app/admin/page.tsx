import { Card } from "@/components/ui/card";
import { Eyebrow } from "@/components/layout/section-header";
import { adminFetch, type AdminStats } from "@/lib/admin";

function dollars(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export default async function AdminOverviewPage(): Promise<React.ReactElement> {
  let stats: AdminStats | null = null;
  let error: string | null = null;
  try {
    stats = await adminFetch<AdminStats>("/api/v1/admin/stats");
  } catch (err) {
    error = err instanceof Error ? err.message : "failed";
  }

  if (error || !stats) {
    return (
      <div
        role="alert"
      >
        Couldn&apos;t load admin stats: {error}
      </div>
    );
  }

  const tiles: Array<{ label: string; value: string; sub?: string }> = [
    { label: "Total users", value: stats.total_users.toLocaleString() },
    {
      label: "Active licenses",
      value: stats.active_licenses.toLocaleString(),
    },
    {
      label: "Lifetime revenue",
      value: dollars(stats.total_revenue_cents),
      sub: `${stats.paid_orders.toLocaleString()} paid orders`,
    },
    {
      label: "Refunded orders",
      value: stats.refunded_orders.toLocaleString(),
    },
    {
      label: "Failed orders",
      value: stats.failed_orders.toLocaleString(),
    },
    {
      label: "Listings pending review",
      value: stats.listings_pending.toLocaleString(),
      sub: `${stats.listings_approved} approved · ${stats.listings_rejected} rejected`,
    },
  ];

  return (
    <div>
      {tiles.map((t) => (
        <Card key={t.label} variant="raised" padding="sm">
          <Eyebrow>{t.label}</Eyebrow>
          <p>
            {t.value}
          </p>
          {t.sub ? <p>{t.sub}</p> : null}
        </Card>
      ))}
    </div>
  );
}
