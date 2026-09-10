import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Section } from "@/components/layout/section";
import { SectionHeader, Eyebrow } from "@/components/layout/section-header";
import { Card } from "@/components/ui/card";
import { Reveal } from "@/components/motion/reveal";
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
      <Section rhythm="loose" className="pb-12">
        <SectionHeader
          as="h1"
          eyebrow="Marketplace"
          title="Templates from other operators."
          lede="Agent configurations and workflow graphs published by Pro-tier license holders. Buy once, install on your own machine, modify freely. Creators keep 83% of every sale."
        />
      </Section>

      <Section rhythm="tight" className="pt-0" width="wide">
        {listings.length === 0 ? (
          <EmptyState />
        ) : (
          // The grid arrives as one gesture rather than card by card on scroll;
          // at three columns, per-card triggers read as jitter.
          <Reveal stepMs={60} travel={16}>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {listings.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </div>
          </Reveal>
        )}
      </Section>
    </>
  );
}

function ListingCard({ listing }: { listing: ListingShape }): React.ReactElement {
  return (
    <Card data-reveal variant="interactive" padding="none" className="group">
      <Link href={`/marketplace/${listing.slug}`} className="flex h-full flex-col p-6">
        <Eyebrow className="text-[10px]">
          {listing.type === "agent_template" ? "Agent template" : "Workflow template"}
        </Eyebrow>
        <div className="mt-2 font-display text-xl font-bold tracking-tightest">
          {listing.name}
        </div>
        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-muted">
          {listing.description || "No description."}
        </p>
        <div className="mt-6 flex items-baseline justify-between">
          <span className="font-mono text-lg font-semibold tabular-nums">
            {formatPrice(listing.price_cents, listing.currency)}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-muted transition-colors duration-standard ease-morph group-hover:text-accent-text">
            View
            <ArrowUpRight className="size-3 transition-transform duration-standard ease-morph group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </span>
        </div>
      </Link>
    </Card>
  );
}

function EmptyState(): React.ReactElement {
  return (
    <Card padding="lg" className="py-16 text-center">
      <Eyebrow className="mb-3">Nothing approved yet</Eyebrow>
      <h2 className="font-display text-2xl font-bold tracking-tightest">
        The marketplace is empty.
      </h2>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
        Pro-tier license holders can publish templates here. Until then, check
        back later.
      </p>
    </Card>
  );
}
