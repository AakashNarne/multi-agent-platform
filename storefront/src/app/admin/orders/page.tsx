import Link from "next/link";

import { RefundButton } from "@/components/admin/refund-button";
import { Badge } from "@/components/ui/badge";
import { adminFetch, type AdminOrder } from "@/lib/admin";

interface PageProps {
  searchParams: { status?: string };
}

const FILTERS = ["all", "paid", "pending", "refunded", "failed"] as const;

function dollars(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export default async function AdminOrdersPage({
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const status = (FILTERS as readonly string[]).includes(searchParams.status ?? "")
    ? searchParams.status
    : "all";
  const query = status && status !== "all" ? `?status=${status}` : "";

  let orders: AdminOrder[] = [];
  let error: string | null = null;
  try {
    orders = await adminFetch<AdminOrder[]>(`/api/v1/admin/orders${query}`);
  } catch (err) {
    error = err instanceof Error ? err.message : "failed";
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs uppercase tracking-widest text-foreground/50 mr-2">
          Filter
        </span>
        {FILTERS.map((f) => {
          const active = (status ?? "all") === f;
          return (
            <Link
              key={f}
              href={f === "all" ? "/admin/orders" : `/admin/orders?status=${f}`}
              className={`px-3 py-1 text-xs rounded-full border ${
                active
                  ? "bg-foreground text-background border-foreground"
                  : "border-foreground/20 text-foreground/70 hover:border-foreground/50"
              }`}
            >
              {f}
            </Link>
          );
        })}
      </div>

      {error && (
        <div className="rounded border border-destructive/30 bg-destructive/5 p-4 text-sm">
          Couldn&apos;t load orders: {error}
        </div>
      )}

      <div className="rounded-lg border border-foreground/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-foreground/5 text-xs uppercase tracking-widest text-foreground/50">
            <tr>
              <th className="text-left px-4 py-3">Order</th>
              <th className="text-left px-4 py-3">Kind</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-right px-4 py-3">Amount</th>
              <th className="text-right px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-foreground/50">
                  No orders.
                </td>
              </tr>
            ) : (
              orders.map((o) => (
                <tr
                  key={o.id}
                  className="border-t border-foreground/10 hover:bg-foreground/[.02]"
                >
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs">{o.id.slice(0, 8)}…</div>
                    <div className="text-xs text-foreground/50">
                      {new Date(o.created_at).toLocaleString()}
                    </div>
                    {o.stripe_payment_intent_id && (
                      <div className="text-[10px] text-foreground/40 font-mono">
                        {o.stripe_payment_intent_id}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">{o.kind}</td>
                  <td className="px-4 py-3">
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
                  <td className="px-4 py-3 text-right tabular-nums">
                    {dollars(o.amount_cents)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <RefundButton
                      orderId={o.id}
                      status={o.status}
                      hasPaymentIntent={Boolean(o.stripe_payment_intent_id)}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
