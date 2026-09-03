import Link from "next/link";

import { ListingRowActions } from "@/components/admin/listing-row-actions";
import { Badge } from "@/components/ui/badge";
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
    ? searchParams.status
    : "all";
  const query = status && status !== "all" ? `?status=${status}` : "";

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
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs uppercase tracking-widest text-foreground/50 mr-2">
          Filter
        </span>
        {FILTERS.map((f) => {
          const active = (status ?? "all") === f;
          return (
            <Link
              key={f}
              href={f === "all" ? "/admin/listings" : `/admin/listings?status=${f}`}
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
          Couldn&apos;t load listings: {error}
        </div>
      )}

      <div className="rounded-lg border border-foreground/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-foreground/5 text-xs uppercase tracking-widest text-foreground/50">
            <tr>
              <th className="text-left px-4 py-3">Title</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-right px-4 py-3">Price</th>
              <th className="text-right px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {listings.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-foreground/50">
                  No listings.
                </td>
              </tr>
            ) : (
              listings.map((l) => (
                <tr
                  key={l.id}
                  className="border-t border-foreground/10 hover:bg-foreground/[.02]"
                >
                  <td className="px-4 py-3">
                    <div className="font-medium">{l.name}</div>
                    <div className="text-xs text-foreground/50 font-mono">
                      {l.slug} · {l.type}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={statusVariant(l.status)}>{l.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {dollars(l.price_cents)}
                  </td>
                  <td className="px-4 py-3">
                    <ListingRowActions
                      listingId={l.id}
                      currentStatus={l.status}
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
