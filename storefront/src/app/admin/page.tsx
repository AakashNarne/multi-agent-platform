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
        className="border border-destructive/30 bg-destructive/5 p-4 text-sm"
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
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {tiles.map((t) => (
        <Card key={t.label} variant="raised" padding="sm" className="space-y-1 p-5">
          <Eyebrow>{t.label}</Eyebrow>
          <p className="font-display text-3xl font-bold tracking-tightest tabular-nums">
            {t.value}
          </p>
          {t.sub ? <p className="text-xs text-muted">{t.sub}</p> : null}
        </Card>
      ))}
    </div>
  );
}
