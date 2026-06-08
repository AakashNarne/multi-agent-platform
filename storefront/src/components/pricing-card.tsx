import Link from "next/link";
import { Check, Minus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Feature {
  label: string;
  included: boolean;
}

interface PricingCardProps {
  name: string;
  price: string;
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
  priceSuffix,
  tagline,
  features,
  cta,
  highlight = false,
}: PricingCardProps): React.ReactElement {
  return (
    <div
      className={cn(
        "border p-8 flex flex-col",
        highlight ? "border-foreground" : "border-foreground/20",
      )}
    >
      <div className="text-xs font-mono uppercase tracking-wider text-muted">
        {name}
      </div>
      <div className="mt-4 flex items-baseline gap-2">
        <span className="text-5xl font-bold font-display">{price}</span>
        <span className="text-sm text-muted">{priceSuffix}</span>
      </div>
      <p className="text-sm text-muted mt-3 leading-relaxed">{tagline}</p>

      <ul className="mt-8 space-y-3 flex-1">
        {features.map((f) => (
          <li key={f.label} className="flex items-start gap-3 text-sm">
            {f.included ? (
              <Check className="size-4 mt-0.5 shrink-0 text-foreground" />
            ) : (
              <Minus className="size-4 mt-0.5 shrink-0 text-muted" />
            )}
            <span className={f.included ? "" : "text-muted line-through"}>
              {f.label}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-8">
        <Link href={cta.href} className="block">
          <Button
            variant={highlight ? "accent" : "outline"}
            size="lg"
            className="w-full"
          >
            {cta.label}
          </Button>
        </Link>
      </div>
    </div>
  );
}
