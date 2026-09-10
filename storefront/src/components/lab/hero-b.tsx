import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DrawRule } from "@/components/motion/draw-rule";
import { Reveal } from "@/components/motion/reveal";
import { SplitHeading } from "@/components/motion/split-heading";

/**
 * B — Ink Only. No brand chroma: the headline runs full bleed, a rule draws
 * itself under it, and the lede sets in two columns. Every bit of the page's
 * interest has to come from type, measure and motion, which is both the risk
 * and the point.
 */
export function HeroB(): React.ReactElement {
  return (
    <div className="container py-24 md:py-32">
      <div className="lab-mono mb-10 flex items-center gap-3 text-xs uppercase tracking-wider text-muted">
        <span>01 — The platform</span>
        <span className="h-px flex-1 bg-foreground/20" />
        <span>Self-hostable · one-time purchase</span>
      </div>

      <SplitHeading
        as="h1"
        className="text-[clamp(2.75rem,8vw,6.5rem)] font-bold leading-[0.98] tracking-[-0.035em]"
      >
        Build AI agents. Run them on your machine. Sell them to others.
      </SplitHeading>

      <DrawRule className="mt-10 text-foreground/25" />

      <Reveal className="mt-10 grid gap-10 md:grid-cols-2">
        <p data-reveal className="text-lg leading-relaxed md:text-xl">
          A complete multi-agent platform you own outright. Run one install
          script, configure agents in a visual builder, ship workflows to a two-sided
          marketplace.
        </p>
        <p data-reveal className="text-lg leading-relaxed text-muted md:text-xl">
          No SaaS, no per-seat fees, no data leaving your laptop. The central
          servers handle the storefront and the licence check, and nothing else.
        </p>
      </Reveal>

      <Reveal className="mt-12 flex flex-wrap gap-3" stepMs={90}>
        <span data-reveal>
          <Button variant="accent" size="lg" className="lab-radius" asChild>
            <Link href="/pricing">
              See pricing <ArrowRight />
            </Link>
          </Button>
        </span>
        <span data-reveal>
          <Button variant="outline" size="lg" className="lab-radius" asChild>
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </span>
      </Reveal>
    </div>
  );
}
