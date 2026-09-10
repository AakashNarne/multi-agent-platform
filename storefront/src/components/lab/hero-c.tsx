import Link from "next/link";
import { ArrowRight, Terminal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { SplitHeading } from "@/components/motion/split-heading";

/**
 * C — Graphite & Cobalt. The control. Deliberately the nearest of the three to
 * the current AI-product house style: a tinted panel, a pill, a centred axis.
 * Restrained enough to be a fair comparison — no gradient, no glow — but it is
 * here to be measured against A and B, not to win.
 */
export function HeroC(): React.ReactElement {
  return (
    <div className="container py-24 text-center md:py-32">
      <div className="lab-mono mx-auto mb-8 inline-flex items-center gap-2 border border-accent/40 bg-accent/10 px-3 py-1 text-xs uppercase tracking-wider text-accent lab-radius">
        <span className="size-1.5 rounded-full bg-accent" />
        Self-hostable · one-time purchase
      </div>

      <SplitHeading
        as="h1"
        className="mx-auto max-w-4xl text-5xl font-bold leading-[1.05] tracking-[-0.03em] md:text-7xl"
      >
        Build AI agents. Run them on your machine. Sell them to others.
      </SplitHeading>

      <Reveal className="mx-auto mt-8 max-w-2xl">
        <p data-reveal className="text-lg leading-relaxed text-muted md:text-xl">
          A complete multi-agent platform you own outright. Run one install
          script, configure agents in a visual builder, ship workflows to a two-sided
          marketplace. No SaaS, no per-seat fees, no data leaving your laptop.
        </p>
        <div data-reveal className="mt-10 flex flex-wrap justify-center gap-3">
          <Button variant="accent" size="lg" className="lab-radius" asChild>
            <Link href="/pricing">
              See pricing <ArrowRight />
            </Link>
          </Button>
          <Button variant="outline" size="lg" className="lab-radius" asChild>
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </div>
        <div
          data-reveal
          className="lab-mono lab-radius mx-auto mt-12 flex max-w-md items-center gap-3 border border-border bg-[hsl(var(--surface))] px-4 py-3 text-left text-sm"
        >
          <Terminal className="size-4 shrink-0 text-accent" />
          <code>scripts/install.sh</code>
        </div>
      </Reveal>
    </div>
  );
}
