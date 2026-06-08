import Link from "next/link";

import { Section } from "@/components/section";
import { formatPrice, listApprovedListings, type ListingShape } from "@/lib/api";

export const metadata = {
  title: "Marketplace — Multi-Agent Platform",
  description:
    "Browse agent and workflow templates published by other operators. Buy once, run on your own machine.",
};

export const dynamic = "force-dynamic";

export default async function MarketplacePage(): Promise<React.ReactElement> {
  const listings = await listApprovedListings();

  return (
    <>
      <Section className="pt-24 pb-12">
        <div className="max-w-2xl">
          <div className="text-xs font-mono uppercase tracking-wider text-muted mb-4">
            Marketplace
          </div>
          <h1 className="text-5xl md:text-6xl font-bold leading-[1.05]">
            Templates from other operators.
          </h1>
          <p className="text-lg text-muted mt-6 leading-relaxed">
            Agent configurations and workflow DAGs published by Pro-tier
            license holders. Buy once, install on your own machine, modify
            freely. Creators keep 83% on every sale.
          </p>
        </div>
      </Section>

      <Section className="pt-0">
        {listings.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {listings.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        )}
      </Section>
    </>
  );
}

function ListingCard({ listing }: { listing: ListingShape }): React.ReactElement {
  return (
    <Link
      href={`/marketplace/${listing.slug}`}
      className="border border-foreground/20 p-6 hover:border-foreground transition-colors flex flex-col"
    >
      <div className="text-[10px] font-mono uppercase tracking-wider text-muted">
        {listing.type === "agent_template" ? "Agent template" : "Workflow template"}
      </div>
      <div className="font-display font-bold text-xl mt-2">{listing.name}</div>
      <p className="text-sm text-muted mt-2 leading-relaxed flex-1 line-clamp-3">
        {listing.description || "No description."}
      </p>
      <div className="mt-6 flex items-baseline justify-between">
        <span className="font-mono text-lg font-semibold">
          {formatPrice(listing.price_cents, listing.currency)}
        </span>
        <span className="text-xs text-muted">View →</span>
      </div>
    </Link>
  );
}

function EmptyState(): React.ReactElement {
  return (
    <div className="border border-foreground/20 p-12 text-center">
      <div className="text-xs font-mono uppercase tracking-wider text-muted mb-3">
        Nothing approved yet
      </div>
      <h2 className="text-2xl font-bold">The marketplace is empty.</h2>
      <p className="text-sm text-muted mt-3 max-w-md mx-auto leading-relaxed">
        Pro-tier license holders can publish templates here. Until then,
        check back later.
      </p>
    </div>
  );
}
