import Link from "next/link";
import { notFound } from "next/navigation";

import { Section } from "@/components/section";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { formatPrice, getListingBySlug } from "@/lib/api";

interface PageProps {
  params: { slug: string };
}

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps) {
  const listing = await getListingBySlug(params.slug);
  if (!listing) return { title: "Not found" };
  return {
    title: `${listing.name} — Marketplace`,
    description: listing.description || `Buy ${listing.name} on the Multi-Agent Platform marketplace.`,
  };
}

export default async function ListingDetailPage({
  params,
}: PageProps): Promise<React.ReactElement> {
  const listing = await getListingBySlug(params.slug);
  if (!listing || listing.status !== "approved") {
    notFound();
  }

  return (
    <Section className="pt-20 pb-20">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
        <div className="md:col-span-2">
          <Link
            href="/marketplace"
            className="text-xs text-muted hover:text-foreground"
          >
            ← back to marketplace
          </Link>
          <div className="text-[10px] font-mono uppercase tracking-wider text-muted mt-6">
            {listing.type === "agent_template" ? "Agent template" : "Workflow template"}
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mt-2">{listing.name}</h1>
          <p className="text-base text-muted mt-6 leading-relaxed whitespace-pre-wrap">
            {listing.description || "No description."}
          </p>
        </div>

        <aside className="border border-foreground/20 p-6 h-fit">
          <div className="text-xs font-mono uppercase tracking-wider text-muted">
            Price
          </div>
          <div className="font-mono text-3xl font-bold mt-1">
            {formatPrice(listing.price_cents, listing.currency)}
          </div>
          <p className="text-xs text-muted mt-2 leading-relaxed">
            One-time. Installs into your own platform. Creator gets 83%; platform fee 17%.
          </p>
          <div className="mt-6">
            <AddToCartButton
              listingId={listing.id}
              slug={listing.slug}
              name={listing.name}
              priceCents={listing.price_cents}
              currency={listing.currency}
            />
          </div>
        </aside>
      </div>
    </Section>
  );
}
