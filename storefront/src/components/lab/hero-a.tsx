import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { SplitHeading } from "@/components/motion/split-heading";

/**
 * A — Graphite & Vermilion. Instrument panel: a measured left column of type
 * against a right rail of mono specifications, hairline rules doing the
 * dividing, and exactly one saturated colour on the page.
 */
export function HeroA(): React.ReactElement {
  return (
    <div className="container grid gap-12 py-24 md:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] md:gap-20 md:py-32">
      <div>
        <div className="lab-mono mb-10 inline-flex items-center gap-2 border border-foreground/25 px-3 py-1 text-xs uppercase tracking-wider">
          <span className="size-2 bg-accent" />
          Self-hostable · one-time purchase
        </div>

        <SplitHeading
          as="h1"
          className="text-5xl font-bold leading-[1.02] tracking-[-0.03em] md:text-7xl"
        >
          Build AI agents. Run them on your machine. Sell them to others.
        </SplitHeading>

        <Reveal className="mt-8 max-w-2xl">
          <p data-reveal className="text-lg leading-relaxed text-muted md:text-xl">
            A complete multi-agent platform you own outright. Run one install
            script, configure agents in a visual builder, ship workflows to a two-sided
            marketplace. No SaaS, no per-seat fees, no data leaving your laptop.
          </p>
          <div data-reveal className="mt-10 flex flex-wrap gap-3">
            <Button variant="accent" size="lg" className="lab-radius" asChild>
              <Link href="/pricing">
                See pricing <ArrowRight />
              </Link>
            </Button>
            <Button variant="outline" size="lg" className="lab-radius" asChild>
              <Link href="/sign-in">Sign in</Link>
            </Button>
          </div>
        </Reveal>
      </div>

      <Reveal className="lab-mono self-end text-xs" stepMs={55}>
        <div className="mb-4 uppercase tracking-wider text-muted">Specification</div>
        {[
          ["Runtime", "FastAPI · LangGraph"],
          ["Store", "Postgres 16 + pgvector"],
          ["Default model", "Ollama, local"],
          ["Licence", "One-time, per install"],
          ["Marketplace cut", "83% to the creator"],
        ].map(([k, v]) => (
          <div
            key={k}
            data-reveal
            className="flex items-baseline justify-between gap-4 border-t border-border py-3"
          >
            <span className="text-muted">{k}</span>
            <span className="text-right">{v}</span>
          </div>
        ))}
      </Reveal>
    </div>
  );
}
