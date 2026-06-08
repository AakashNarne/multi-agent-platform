import Link from "next/link";
import { ArrowRight, Bot, Network, Zap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Section } from "@/components/section";

export default function LandingPage(): React.ReactElement {
  return (
    <>
      {/* Hero */}
      <Section className="pt-24 md:pt-32 pb-16 md:pb-20">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 border border-foreground/20 px-3 py-1 mb-8">
            <span className="size-2 bg-accent" />
            <span className="text-xs font-mono uppercase tracking-wider">
              Self-hostable · one-time purchase
            </span>
          </div>
          <h1 className="text-5xl md:text-7xl font-bold leading-[1.05]">
            Build AI agents. Run them on your machine. Sell them to others.
          </h1>
          <p className="text-lg md:text-xl text-muted mt-8 max-w-2xl leading-relaxed">
            A complete multi-agent platform you own outright. Docker-compose
            up, configure agents in a visual builder, ship workflows to a
            two-sided marketplace. No SaaS, no per-seat fees, no data leaving
            your laptop.
          </p>
          <div className="flex flex-wrap gap-3 mt-10">
            <Link href="/pricing">
              <Button variant="accent" size="lg">
                See pricing <ArrowRight />
              </Button>
            </Link>
            <Link href="/sign-in">
              <Button variant="outline" size="lg">
                Sign in
              </Button>
            </Link>
          </div>
        </div>
      </Section>

      {/* Value props */}
      <Section bordered>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-16">
          <ValueProp
            icon={<Bot />}
            title="Visual agent builder"
            body="Form-driven create / edit, tool picker (web fetch, Python sandbox, SQL, more), memory and LLM config. Live event tail when you run them."
          />
          <ValueProp
            icon={<Network />}
            title="Workflow DAGs"
            body="React Flow canvas. Drag agents, connect with conditional edges, scratchpad threads outputs into the next node. Per-node live status."
          />
          <ValueProp
            icon={<Zap />}
            title="Triggers + scheduler"
            body="Cron schedules and webhook entry points out of the box. APScheduler runs in-process; webhook tokens are generated server-side."
          />
        </div>
      </Section>

      {/* How it works */}
      <Section bordered>
        <div className="max-w-2xl mb-12">
          <div className="text-xs font-mono uppercase tracking-wider text-muted mb-4">
            How it works
          </div>
          <h2 className="text-4xl md:text-5xl font-bold leading-tight">
            Three commands and you're orchestrating.
          </h2>
        </div>
        <ol className="space-y-8">
          <Step
            n={1}
            title="Install"
            body="One-time download. `docker compose up -d` brings up Postgres + Redis + Ollama on your machine. No cloud account required."
          />
          <Step
            n={2}
            title="Build"
            body="Open the in-product UI, create an agent, drop it into a workflow on the visual canvas. Tools, memory, conditional edges, all configurable."
          />
          <Step
            n={3}
            title="Ship"
            body="Schedule it with cron, expose a webhook, or sell the template on the marketplace. The platform keeps 17% on marketplace sales — your cut is 83%, paid via Stripe Connect."
          />
        </ol>
      </Section>

      {/* CTA */}
      <Section bordered className="text-center">
        <h2 className="text-4xl md:text-5xl font-bold">
          Own the platform. Skip the per-seat tax.
        </h2>
        <p className="text-muted mt-4 max-w-xl mx-auto">
          $10 for the Basic license. Upgrade to Pro for an additional $15 if
          you want to publish marketplace listings. That's the whole price
          list.
        </p>
        <div className="mt-10">
          <Link href="/pricing">
            <Button variant="accent" size="lg">
              Pricing <ArrowRight />
            </Button>
          </Link>
        </div>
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
    <div>
      <div className="size-10 border border-foreground inline-flex items-center justify-center mb-5">
        {icon}
      </div>
      <div className="font-semibold text-lg">{title}</div>
      <p className="text-sm text-muted mt-2 leading-relaxed">{body}</p>
    </div>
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
      <div className="font-mono text-sm text-muted shrink-0 w-8 pt-1">
        0{n}.
      </div>
      <div className="flex-1">
        <div className="font-semibold text-xl">{title}</div>
        <p className="text-muted mt-2 leading-relaxed max-w-2xl">{body}</p>
      </div>
    </li>
  );
}
