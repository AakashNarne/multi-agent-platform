import { FilterPills } from "@/components/admin/filter-pills";
import { ListingRowActions } from "@/components/admin/listing-row-actions";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { adminFetch, type AdminListing } from "@/lib/admin";

interface PageProps {
  searchParams: Promise<{ status?: string }>;
}

const FILTERS = ["all", "pending", "approved", "rejected", "draft"] as const;

function dollars(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export default async function AdminListingsPage({
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const { status: rawStatus } = await searchParams;
  const status = (FILTERS as readonly string[]).includes(rawStatus ?? "")
    ? (rawStatus ?? "all")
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
    <div>
      <FilterPills basePath="/admin/listings" filters={FILTERS} active={status} />

      {error ? (
        <div
          role="alert"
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
                <TD colSpan={4}>
                  No listings.
                </TD>
              </TR>
            ) : (
              listings.map((l) => (
                <TR
                  key={l.id}
                >
                  <TD>
                    <div>{l.name}</div>
                    <div>
                      {l.slug} · {l.type}
                    </div>
                  </TD>
                  <TD>
                    <Badge>{l.status}</Badge>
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
