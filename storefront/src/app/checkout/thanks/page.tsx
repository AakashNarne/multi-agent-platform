import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Section } from "@/components/layout/section";
import { SectionHeader, Eyebrow } from "@/components/layout/section-header";

interface PageProps {
  searchParams: { ids?: string; paid?: string };
}

export default function ThanksPage({
  searchParams,
}: PageProps): React.ReactElement {
  const ids = (searchParams.ids ?? "").split(",").filter(Boolean);
  const paid = searchParams.paid === "1";

  return (
    <Section rhythm="default">
      <div className="max-w-2xl">
        <SectionHeader
          as="h1"
          eyebrow={paid ? "Payment confirmed" : "Order received"}
          title={
            paid ? "Thanks. Payment confirmed." : "Thanks. Your order is queued."
          }
          lede={
            paid ? (
              <>
                We&apos;ve charged your card and created {ids.length} order
                {ids.length === 1 ? "" : "s"}. Stripe confirms by webhook within a
                few seconds — for a license purchase, your key appears on your
                account page once that clears.
              </>
            ) : (
              <>
                We&apos;ve created {ids.length} pending order
                {ids.length === 1 ? "" : "s"} on your account. Stripe is not
                configured in this install, so no card was charged — orders stay
                at status <span className="font-mono">pending</span> until a
                Stripe key is added.
              </>
            )
          }
        />

        {ids.length > 0 ? (
          <Card variant="raised" padding="md" className="mt-8">
            <Eyebrow>Order IDs</Eyebrow>
            <ul className="mt-2 space-y-1">
              {ids.map((id) => (
                <li key={id} className="font-mono text-xs">
                  {id}
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <div className="mt-10 flex flex-wrap gap-3">
          <Button size="lg" asChild>
            <Link href="/marketplace">Back to marketplace</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/account">View account</Link>
          </Button>
        </div>
      </div>
    </Section>
  );
}
