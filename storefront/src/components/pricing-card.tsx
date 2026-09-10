import Link from "next/link";
import { Check, Minus } from "lucide-react";

import { Stack } from "@/components/layout/stack";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Eyebrow } from "@/components/layout/section-header";
import { CountUp } from "@/components/motion/count-up";
import { cn } from "@/lib/utils";

interface Feature {
  label: string;
  included: boolean;
}

interface PricingCardProps {
  name: string;
  /**
   * The figure alone. It is a number rather than a formatted string so the
   * counter can animate it; the currency and any leading "+" go in `pricePrefix`.
   */
  price: number;
  pricePrefix?: string;
  /** e.g. "one-time" or "additional, one-time" */
  priceSuffix: string;
  tagline: string;
  features: Feature[];
  cta: { label: string; href: string };
  highlight?: boolean;
}

/**
 * NOTE: the card marks itself `data-reveal`, which globals.css hides pre-paint.
 * It must therefore be rendered inside a `<Reveal>` — that is what animates it
 * back to visible. Outside one it stays invisible forever.
 */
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
    <Card
      data-reveal
      variant={highlight ? "raised" : "flat"}
      padding="lg"
      className={cn("flex flex-col", highlight ? "border-foreground" : null)}
    >
      <Stack gap="sm">
        <Eyebrow>{name}</Eyebrow>
        <div className="flex items-baseline gap-2">
          {/* CountUp renders its final value on the server, so the price is
              correct for crawlers and for anyone with motion turned off — the
              animation only ever rewrites text that is already on the page. */}
          <CountUp
            to={price}
            prefix={pricePrefix}
            className="font-display text-5xl font-bold tracking-tightest"
          />
          <span className="text-sm text-muted">{priceSuffix}</span>
        </div>
        <p className="text-sm leading-relaxed text-muted">{tagline}</p>
      </Stack>

      <ul className="mt-8 flex-1 space-y-3">
        {features.map((f) => (
          <li key={f.label} className="flex items-start gap-3 text-sm">
            {f.included ? (
              <Check className="mt-0.5 size-4 shrink-0 text-accent-text" />
            ) : (
              <Minus className="mt-0.5 size-4 shrink-0 text-muted" />
            )}
            <span className={f.included ? undefined : "text-muted line-through"}>
              {f.label}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-8">
        <Button
          variant={highlight ? "accent" : "outline"}
          size="lg"
          className="w-full"
          asChild
        >
          <Link href={cta.href}>{cta.label}</Link>
        </Button>
      </div>
    </Card>
  );
}
