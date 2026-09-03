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
      <div className="rounded border border-destructive/30 bg-destructive/5 p-4 text-sm">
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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {tiles.map((t) => (
        <div
          key={t.label}
          className="rounded-lg border border-foreground/10 p-5 space-y-1"
        >
          <p className="text-xs uppercase tracking-widest text-foreground/50">
            {t.label}
          </p>
          <p className="font-display text-3xl font-bold tracking-tight">
            {t.value}
          </p>
          {t.sub && (
            <p className="text-xs text-foreground/50">{t.sub}</p>
          )}
        </div>
      ))}
    </div>
  );
}
