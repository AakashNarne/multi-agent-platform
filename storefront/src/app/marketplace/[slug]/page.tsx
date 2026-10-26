import Link from "next/link";

import { notFound } from "next/navigation";

import { Section } from "@/components/layout/section";
import { Eyebrow } from "@/components/layout/section-header";

import { Card } from "@/components/ui/card";

import { AddToCartButton } from "@/components/add-to-cart-button";
import { formatPrice, getListingBySlug } from "@/lib/api";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const listing = await getListingBySlug(slug);
  if (!listing) return { title: "Not found" };
  return {
    title: `${listing.name} — Marketplace`,
    description:
      listing.description ||
      `Buy ${listing.name} on the Multi-Agent Platform marketplace.`,
  };
}

export default async function ListingDetailPage({
  params,
}: PageProps): Promise<React.ReactElement> {
  const { slug } = await params;
  const listing = await getListingBySlug(slug);
  if (!listing || listing.status !== "approved") {
    notFound();
  }

  return (
    <Section>
      {/* Restrained on purpose: this page's job is to get someone to the buy
          button, and the buy button is one step from a payment form. The
          arrival is a single settle, with nothing scroll-triggered below it. */}
      
        <div>
          <div>
            <Link
              href="/marketplace"
            >
              
              Back to marketplace
            </Link>

            
              <Eyebrow>
                {listing.type === "agent_template"
                  ? "Agent template"
                  : "Workflow template"}
              </Eyebrow>
              <h1>
                {listing.name}
              </h1>
              <p>
                {listing.description || "No description."}
              </p>
            
          </div>

          <Card variant="raised" padding="md">
            
              <Eyebrow>Price</Eyebrow>
              <div>
                {formatPrice(listing.price_cents, listing.currency)}
              </div>
              <p>
                One-time. Installs into your own platform. The creator gets 83%;
                the platform fee is 17%.
              </p>
            
            <div>
              <AddToCartButton
                listingId={listing.id}
                slug={listing.slug}
                name={listing.name}
                priceCents={listing.price_cents}
                currency={listing.currency}
              />
            </div>
          </Card>
        </div>
      
    </Section>
  );
}
