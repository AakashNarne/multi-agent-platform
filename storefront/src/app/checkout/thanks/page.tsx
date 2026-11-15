import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Section } from "@/components/layout/section";
import { SectionHeader, Eyebrow } from "@/components/layout/section-header";

interface PageProps {
  searchParams: Promise<{ ids?: string; paid?: string }>;
}

export default async function ThanksPage({
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const sp = await searchParams;
  const ids = (sp.ids ?? "").split(",").filter(Boolean);
  const paid = sp.paid === "1";

  return (
    <Section>
      <div>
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
                at status <span>pending</span> until a
                Stripe key is added.
              </>
            )
          }
        />

        {ids.length > 0 ? (
          <Card variant="raised" padding="md">
            <Eyebrow>Order IDs</Eyebrow>
            <ul>
              {ids.map((id) => (
                <li key={id}>
                  {id}
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <div>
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
