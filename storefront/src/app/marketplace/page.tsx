import Link from "next/link";


import { Section } from "@/components/layout/section";
import { SectionHeader, Eyebrow } from "@/components/layout/section-header";
import { Card } from "@/components/ui/card";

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
      <Section>
        <SectionHeader
          as="h1"
          eyebrow="Marketplace"
          title="Templates from other operators."
          lede="Agent configurations and workflow graphs published by Pro-tier license holders. Buy once, install on your own machine, modify freely. Creators keep 83% of every sale."
        />
      </Section>

      <Section>
        {listings.length === 0 ? (
          <EmptyState />
        ) : (
          // The grid arrives as one gesture rather than card by card on scroll;
          // at three columns, per-card triggers read as jitter.
          
            <div>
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
    <Card variant="interactive" padding="none">
      <Link href={`/marketplace/${listing.slug}`}>
        <Eyebrow>
          {listing.type === "agent_template" ? "Agent template" : "Workflow template"}
        </Eyebrow>
        <div>
          {listing.name}
        </div>
        <p>
          {listing.description || "No description."}
        </p>
        <div>
          <span>
            {formatPrice(listing.price_cents, listing.currency)}
          </span>
          <span>
            View
            
          </span>
        </div>
      </Link>
    </Card>
  );
}

function EmptyState(): React.ReactElement {
  return (
    <Card padding="lg">
      <Eyebrow>Nothing approved yet</Eyebrow>
      <h2>
        The marketplace is empty.
      </h2>
      <p>
        Pro-tier license holders can publish templates here. Until then, check
        back later.
      </p>
    </Card>
  );
}
