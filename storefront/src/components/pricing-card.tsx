import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Eyebrow } from "@/components/layout/section-header";

interface Feature {
  label: string;
  included: boolean;
}

interface PricingCardProps {
  name: string;
  /** The figure alone; the currency and any leading "+" go in `pricePrefix`. */
  price: number;
  pricePrefix?: string;
  /** e.g. "one-time" or "additional, one-time" */
  priceSuffix: string;
  tagline: string;
  features: Feature[];
  cta: { label: string; href: string };
  highlight?: boolean;
}

export function PricingCard({
  name,
  price,
  pricePrefix = "$",
  priceSuffix,
  tagline,
  features,
  cta,
  highlight = false,
}: PricingCardProps): React.ReactElement {
  return (
    <Card>
      <Eyebrow>{name}</Eyebrow>
      <div>
        <span>
          {pricePrefix}
          {price}
        </span>{" "}
        <span>{priceSuffix}</span>
      </div>
      <p>{tagline}</p>

      <ul>
        {features.map((f) => (
          <li key={f.label}>
            {/* The tick / strikethrough that carried this used to be an icon
                plus a line-through rule. Both were styling, so the state is
                spelled out instead. */}
            <span>{f.included ? "included" : "not included"}</span>{" "}
            <span>{f.label}</span>
          </li>
        ))}
      </ul>

      <div>
        <Button variant={highlight ? "accent" : "outline"} size="lg" asChild>
          <Link href={cta.href}>{cta.label}</Link>
        </Button>
      </div>
    </Card>
  );
}
