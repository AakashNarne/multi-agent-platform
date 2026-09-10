import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";

import { Section } from "@/components/layout/section";
import { Eyebrow } from "@/components/layout/section-header";
import { Stack } from "@/components/layout/stack";
import { Card } from "@/components/ui/card";
import { Reveal } from "@/components/motion/reveal";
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
    description:
      listing.description ||
      `Buy ${listing.name} on the Multi-Agent Platform marketplace.`,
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
    <Section rhythm="default" width="wide">
      {/* Restrained on purpose: this page's job is to get someone to the buy
          button, and the buy button is one step from a payment form. The
          arrival is a single settle, with nothing scroll-triggered below it. */}
      <Reveal stepMs={80} travel={12}>
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
          <div className="md:col-span-2">
            <Link
              href="/marketplace"
              className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors duration-standard ease-morph hover:text-foreground"
            >
              <ArrowLeft className="size-3" />
              Back to marketplace
            </Link>

            <Stack gap="sm" className="mt-6" data-reveal>
              <Eyebrow className="text-[10px]">
                {listing.type === "agent_template"
                  ? "Agent template"
                  : "Workflow template"}
              </Eyebrow>
              <h1 className="font-display text-4xl font-bold tracking-tightest md:text-5xl">
                {listing.name}
              </h1>
              <p className="mt-4 whitespace-pre-wrap text-base leading-relaxed text-muted">
                {listing.description || "No description."}
              </p>
            </Stack>
          </div>

          <Card data-reveal variant="raised" padding="md" className="h-fit">
            <Stack gap="xs">
              <Eyebrow>Price</Eyebrow>
              <div className="font-mono text-3xl font-bold tabular-nums">
                {formatPrice(listing.price_cents, listing.currency)}
              </div>
              <p className="text-xs leading-relaxed text-muted">
                One-time. Installs into your own platform. The creator gets 83%;
                the platform fee is 17%.
              </p>
            </Stack>
            <div className="mt-6">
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
      </Reveal>
    </Section>
  );
}
