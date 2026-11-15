import { FilterPills } from "@/components/admin/filter-pills";
import { RefundButton } from "@/components/admin/refund-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { adminFetch, type AdminOrder } from "@/lib/admin";

interface PageProps {
  searchParams: Promise<{ status?: string }>;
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
  const { status: rawStatus } = await searchParams;
  const status = (FILTERS as readonly string[]).includes(rawStatus ?? "")
    ? (rawStatus ?? "all")
    : "all";
  const query = status !== "all" ? `?status=${status}` : "";

  let orders: AdminOrder[] = [];
  let error: string | null = null;
  try {
    orders = await adminFetch<AdminOrder[]>(`/api/v1/admin/orders${query}`);
  } catch (err) {
    error = err instanceof Error ? err.message : "failed";
  }

  return (
    <div>
      <FilterPills basePath="/admin/orders" filters={FILTERS} active={status} />

      {error ? (
        <div
          role="alert"
        >
          Couldn&apos;t load orders: {error}
        </div>
      ) : null}

      <Card padding="none">
        <Table>
          <THead>
            <TR>
              <TH>Order</TH>
              <TH>Kind</TH>
              <TH>Status</TH>
              <TH numeric>Amount</TH>
              <TH numeric>Action</TH>
            </TR>
          </THead>
          <TBody>
            {orders.length === 0 ? (
              <TR>
                <TD colSpan={5}>
                  No orders.
                </TD>
              </TR>
            ) : (
              orders.map((o) => (
                <TR
                  key={o.id}
                >
                  <TD>
                    <div>{o.id.slice(0, 8)}…</div>
                    <div>
                      {new Date(o.created_at).toLocaleString()}
                    </div>
                    {o.stripe_payment_intent_id ? (
                      <div>
                        {o.stripe_payment_intent_id}
                      </div>
                    ) : null}
                  </TD>
                  <TD>{o.kind}</TD>
                  <TD>
                    <Badge
                    >
                      {o.status}
                    </Badge>
                  </TD>
                  <TD numeric>{dollars(o.amount_cents)}</TD>
                  <TD numeric>
                    <RefundButton
                      orderId={o.id}
                      status={o.status}
                      hasPaymentIntent={Boolean(o.stripe_payment_intent_id)}
                    />
                  </TD>
                </TR>
              ))
            )}
          </TBody>
        </Table>
      </Card>
    </div>
  );
}
