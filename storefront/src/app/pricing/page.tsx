import { PricingCard } from "@/components/pricing-card";
import { Section } from "@/components/section";

export const metadata = {
  title: "Pricing — Multi-Agent Platform",
  description:
    "One-time pricing. $10 for the Basic license, $15 to upgrade to Pro. No subscriptions, no per-seat fees.",
};

export default function PricingPage(): React.ReactElement {
  return (
    <>
      <Section className="pt-24 pb-12">
        <div className="max-w-2xl">
          <div className="text-xs font-mono uppercase tracking-wider text-muted mb-4">
            Pricing
          </div>
          <h1 className="text-5xl md:text-6xl font-bold leading-[1.05]">
            Two prices. One-time. That's it.
          </h1>
          <p className="text-lg text-muted mt-6 leading-relaxed">
            Bring your own LLM keys, run on your own machine, own the install
            forever. No subscriptions, no per-seat tax, no usage metering. Pro
            adds the ability to publish marketplace listings — keep 83% on
            every sale, settled via Stripe Connect.
          </p>
        </div>
      </Section>

      <Section className="pt-0">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl">
          <PricingCard
            name="Basic"
            price="$10"
            priceSuffix="one-time"
            tagline="Everything you need to build, run, and schedule multi-agent workflows on your own machine."
            features={[
              { label: "Self-hosted (Docker Compose)", included: true },
              { label: "Unlimited agents and workflows", included: true },
              { label: "Visual workflow builder (React Flow)", included: true },
              { label: "Cron + webhook triggers", included: true },
              { label: "Live event stream + monitoring dashboard", included: true },
              { label: "Bring-your-own LLM keys (Anthropic / OpenAI / Gemini / Ollama / OpenRouter)", included: true },
              { label: "Publish on the marketplace", included: false },
              { label: "Marketplace creator payouts (Stripe Connect)", included: false },
            ]}
            cta={{ label: "Get Basic", href: "/sign-in" }}
          />

          <PricingCard
            name="Pro"
            price="+$15"
            priceSuffix="additional, one-time"
            tagline="Adds the ability to sell your agent and workflow templates on the marketplace."
            highlight
            features={[
              { label: "Everything in Basic", included: true },
              { label: "Publish unlimited marketplace listings", included: true },
              { label: "Earn 83% on every marketplace sale", included: true },
              { label: "Stripe Connect creator payouts", included: true },
              { label: "Listing analytics", included: true },
              { label: "Priority new-provider integrations", included: true },
              { label: "Lock-in", included: false },
              { label: "Per-seat fees", included: false },
            ]}
            cta={{ label: "Get Pro", href: "/sign-in" }}
          />
        </div>
      </Section>

      <Section bordered>
        <div className="max-w-2xl mb-12">
          <div className="text-xs font-mono uppercase tracking-wider text-muted mb-4">
            FAQ
          </div>
          <h2 className="text-4xl font-bold">Common questions.</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10">
          <Faq
            q="Is this really a one-time purchase?"
            a="Yes. There are no subscriptions, no usage charges, no per-seat fees. You buy the license, you keep it. Software updates are included for the lifetime of the major version."
          />
          <Faq
            q="What about LLM costs?"
            a="You bring your own keys. The platform supports Anthropic, OpenAI, Gemini, OpenRouter, and a local Ollama install. Each agent can use a different provider. We never see your tokens."
          />
          <Faq
            q="What's the marketplace cut?"
            a="17%. You keep 83% on every marketplace sale. Payouts are handled through Stripe Connect — money goes straight to your bank, on your schedule."
          />
          <Faq
            q="Can I upgrade Basic → Pro later?"
            a="Yes. $15 at any time. Your install is converted in place — no migration, no reinstall."
          />
          <Faq
            q="Do you offer refunds?"
            a="14-day no-questions-asked. If something doesn't fit, just ask. You retain access until the refund processes."
          />
          <Faq
            q="Is the source open?"
            a="Dependencies are open. The platform itself is source-available to license holders. You can read and modify everything you run; you just can't redistribute it as a competing product."
          />
        </div>
      </Section>
    </>
  );
}

function Faq({ q, a }: { q: string; a: string }): React.ReactElement {
  return (
    <div>
      <h3 className="font-semibold text-base">{q}</h3>
      <p className="text-sm text-muted mt-2 leading-relaxed">{a}</p>
    </div>
  );
}
