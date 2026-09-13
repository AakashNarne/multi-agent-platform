import Link from "next/link";

import { Section } from "@/components/layout/section";
import { SectionHeader, Eyebrow } from "@/components/layout/section-header";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardTitle } from "@/components/ui/card";

export default function LandingPage(): React.ReactElement {
  return (
    <>
      {/* ---------------------------------------------------------- hero -- */}
      <Section>
        <p>Self-hostable · one-time purchase</p>

        <h1>Build AI agents. Run them on your machine. Sell them to others.</h1>

        <p>
          A complete multi-agent platform you own outright. Run one install
          script, build agents in a visual editor, and ship workflows to a
          two-sided marketplace. No SaaS, no per-seat fees, no data leaving your
          laptop.
        </p>

        <div>
          <Button variant="accent" size="lg" asChild>
            <Link href="/pricing">See pricing</Link>
          </Button>
          <Button variant="outline" size="lg" asChild>
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </div>
      </Section>

      {/* -------------------------------------------------- value props -- */}
      <Section>
        <ValueProp
          title="Visual agent builder"
          body="Form-driven create and edit, a tool picker covering web fetch, a Python sandbox and SQL, plus memory and model settings. Live event tail while it runs."
        />
        <ValueProp
          title="Workflow DAGs"
          body="Drag agents onto a canvas and wire them with conditional edges. A shared scratchpad threads each output into the next node, with per-node status as it runs."
        />
        <ValueProp
          title="Triggers and scheduling"
          body="Cron schedules and webhook entry points out of the box. The scheduler runs in-process; webhook tokens are generated server-side."
        />
      </Section>

      {/* ------------------------------------------------- how it works -- */}
      <Section>
        <SectionHeader
          eyebrow="How it works"
          title="Three steps and you're orchestrating."
        />

        <ol>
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
      </Section>

      {/* ----------------------------------------------------------- CTA -- */}
      <Section>
        <h2>Own the platform. Skip the per-seat tax.</h2>
        <p>
          $10 for the Basic license. Another $15 for Pro if you want to publish
          marketplace listings. That is the whole price list.
        </p>
        <div>
          <Button variant="accent" size="lg" asChild>
            <Link href="/pricing">Pricing</Link>
          </Button>
        </div>
      </Section>
    </>
  );
}

function ValueProp({
  title,
  body,
}: {
  title: string;
  body: string;
}): React.ReactElement {
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      <CardBody>{body}</CardBody>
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
    <li>
      <Eyebrow>0{n}.</Eyebrow>
      <div>{title}</div>
      <p>{body}</p>
    </li>
  );
}
