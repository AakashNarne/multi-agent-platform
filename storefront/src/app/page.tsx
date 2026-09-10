import Link from "next/link";
import { ArrowRight, Bot, Network, Zap } from "lucide-react";

import { Section } from "@/components/layout/section";
import { SectionHeader, Eyebrow } from "@/components/layout/section-header";
import { Stack } from "@/components/layout/stack";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardTitle } from "@/components/ui/card";
import { Reveal } from "@/components/motion/reveal";
import { SplitHeading } from "@/components/motion/split-heading";
import { DrawRule } from "@/components/motion/draw-rule";
import { Scrub } from "@/components/motion/scrub";

/**
 * The landing page is the thesis for the whole identity: quiet ground, loud
 * motion. Every animated element here is a leaf `"use client"` import
 * (Reveal / SplitHeading / DrawRule / Scrub) so this page itself stays a
 * Server Component — one anime.js import in this file would convert the whole
 * subtree.
 */
export default function LandingPage(): React.ReactElement {
  return (
    <>
      {/* ---------------------------------------------------------- hero -- */}
      <Section rhythm="loose" className="pb-16 md:pb-20">
        <Stack gap="lg" className="max-w-3xl">
          <Reveal stepMs={90}>
            <div
              data-reveal
              className="mb-8 inline-flex items-center gap-2 border border-foreground/20 px-3 py-1"
            >
              <span className="size-2 bg-accent" />
              <span className="font-mono text-xs uppercase tracking-wider">
                Self-hostable · one-time purchase
              </span>
            </div>

            {/* The one place a heading animates per word. Everywhere else the
                whole block arrives at once — reserving this treatment is what
                keeps it reading as emphasis rather than as a house tic. */}
            <SplitHeading
              as="h1"
              className="font-display text-5xl font-bold leading-[1.05] tracking-tightest md:text-7xl"
            >
              Build AI agents. Run them on your machine. Sell them to others.
            </SplitHeading>

            <p
              data-reveal
              className="mt-8 max-w-2xl text-lg leading-relaxed text-muted md:text-xl"
            >
              A complete multi-agent platform you own outright. Run one install
              script, build agents in a visual editor, and ship workflows to a
              two-sided marketplace. No SaaS, no per-seat fees, no data leaving
              your laptop.
            </p>

            <div data-reveal className="mt-10 flex flex-wrap gap-3">
              <Button variant="accent" size="lg" asChild>
                <Link href="/pricing">
                  See pricing <ArrowRight />
                </Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link href="/sign-in">Sign in</Link>
              </Button>
            </div>
          </Reveal>
        </Stack>
      </Section>

      {/* -------------------------------------------------- value props -- */}
      <Section rule>
        <Reveal stepMs={110} travel={18}>
          <div className="grid grid-cols-1 gap-12 md:grid-cols-3 md:gap-16">
            <ValueProp
              icon={<Bot />}
              title="Visual agent builder"
              body="Form-driven create and edit, a tool picker covering web fetch, a Python sandbox and SQL, plus memory and model settings. Live event tail while it runs."
            />
            <ValueProp
              icon={<Network />}
              title="Workflow DAGs"
              body="Drag agents onto a canvas and wire them with conditional edges. A shared scratchpad threads each output into the next node, with per-node status as it runs."
            />
            <ValueProp
              icon={<Zap />}
              title="Triggers and scheduling"
              body="Cron schedules and webhook entry points out of the box. The scheduler runs in-process; webhook tokens are generated server-side."
            />
          </div>
        </Reveal>
      </Section>

      {/* ------------------------------------------------- how it works -- */}
      <Section rule>
        <Stack gap="xl">
          <SectionHeader
            eyebrow="How it works"
            title="Three steps and you're orchestrating."
          />

          {/* The scrubbed bar is tied to scroll position, not to a clock, so it
              fills as you read the three steps and empties if you scroll back
              up. One such moment on the page; more would read as decoration. */}
          <div className="flex flex-col gap-10">
            <Scrub className="h-px w-full bg-border" />

            <ol className="flex flex-col gap-10">
              <Step
                n={1}
                title="Install"
                body="One-time download, then one install script. It sets up Postgres, Redis and Ollama as services on your own machine — no containers, no cloud account."
              />
              <Step
                n={2}
                title="Build"
                body="Open the in-product UI, create an agent, drop it into a workflow on the canvas. Tools, memory and conditional edges are all configurable from there."
              />
              <Step
                n={3}
                title="Ship"
                body="Put it on a cron, expose it as a webhook, or sell the template on the marketplace. We keep 17% of a marketplace sale; your cut is 83%, paid out through Stripe."
              />
            </ol>
          </div>
        </Stack>
      </Section>

      {/* ----------------------------------------------------------- CTA -- */}
      <Section rule rhythm="loose">
        <Reveal stepMs={90}>
          <Stack gap="md" className="items-center text-center">
            <h2
              data-reveal
              className="font-display text-4xl font-bold tracking-tightest md:text-5xl"
            >
              Own the platform. Skip the per-seat tax.
            </h2>
            <p data-reveal className="max-w-xl text-muted">
              $10 for the Basic license. Another $15 for Pro if you want to
              publish marketplace listings. That is the whole price list.
            </p>
            <div data-reveal className="mt-6">
              <Button variant="accent" size="lg" asChild>
                <Link href="/pricing">
                  Pricing <ArrowRight />
                </Link>
              </Button>
            </div>
          </Stack>
        </Reveal>
      </Section>
    </>
  );
}

function ValueProp({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}): React.ReactElement {
  return (
    <Card data-reveal variant="flat" padding="none" className="border-0">
      <Stack gap="sm">
        <div className="inline-flex size-10 items-center justify-center border border-foreground">
          {icon}
        </div>
        {/* Each card's rule draws itself as the group arrives, which is what
            ties the three columns together as one gesture rather than three. */}
        <DrawRule className="w-10 text-accent" />
        <CardTitle>{title}</CardTitle>
        <CardBody>{body}</CardBody>
      </Stack>
    </Card>
  );
}

function Step({
  n,
  title,
  body,
}: {
  n: number;
  title: string;
  body: string;
}): React.ReactElement {
  return (
    <li className="flex gap-6 md:gap-10">
      <Eyebrow className="w-8 shrink-0 pt-1.5 tabular-nums">0{n}.</Eyebrow>
      <Stack gap="xs" className="flex-1">
        <div className="font-display text-xl font-semibold tracking-tightest">
          {title}
        </div>
        <p className="max-w-2xl leading-relaxed text-muted">{body}</p>
      </Stack>
    </li>
  );
}
