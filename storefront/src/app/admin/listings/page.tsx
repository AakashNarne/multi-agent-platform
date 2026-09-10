import { FilterPills } from "@/components/admin/filter-pills";
import { ListingRowActions } from "@/components/admin/listing-row-actions";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { adminFetch, type AdminListing } from "@/lib/admin";

interface PageProps {
  searchParams: { status?: string };
}

const FILTERS = ["all", "pending", "approved", "rejected", "draft"] as const;

function dollars(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

function statusVariant(s: string): "accent" | "outline" | "destructive" {
  if (s === "approved") return "accent";
  if (s === "rejected") return "destructive";
  return "outline";
}

export default async function AdminListingsPage({
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const status = (FILTERS as readonly string[]).includes(searchParams.status ?? "")
    ? (searchParams.status ?? "all")
    : "all";
  const query = status !== "all" ? `?status=${status}` : "";

  let listings: AdminListing[] = [];
  let error: string | null = null;
  try {
    listings = await adminFetch<AdminListing[]>(
      `/api/v1/admin/listings${query}`,
    );
  } catch (err) {
    error = err instanceof Error ? err.message : "failed";
  }

  return (
    <div className="space-y-5">
      <FilterPills basePath="/admin/listings" filters={FILTERS} active={status} />

      {error ? (
        <div
          role="alert"
          className="border border-destructive/30 bg-destructive/5 p-4 text-sm"
        >
          Couldn&apos;t load listings: {error}
        </div>
      ) : null}

      <Card padding="none">
        <Table>
          <THead>
            <TR>
              <TH>Title</TH>
              <TH>Status</TH>
              <TH numeric>Price</TH>
              <TH numeric>Actions</TH>
            </TR>
          </THead>
          <TBody>
            {listings.length === 0 ? (
              <TR>
                <TD colSpan={4} className="py-10 text-center text-muted">
                  No listings.
                </TD>
              </TR>
            ) : (
              listings.map((l) => (
                <TR
                  key={l.id}
                  className="transition-colors duration-standard ease-morph hover:bg-foreground/[.02]"
                >
                  <TD>
                    <div className="font-medium">{l.name}</div>
                    <div className="font-mono text-xs text-muted">
                      {l.slug} · {l.type}
                    </div>
                  </TD>
                  <TD>
                    <Badge variant={statusVariant(l.status)}>{l.status}</Badge>
                  </TD>
                  <TD numeric>{dollars(l.price_cents)}</TD>
                  <TD numeric>
                    <ListingRowActions listingId={l.id} currentStatus={l.status} />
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
