import { Section } from "@/components/layout/section";
import { SectionHeader } from "@/components/layout/section-header";
import { Stack } from "@/components/layout/stack";
import { PricingCard } from "@/components/pricing-card";
import { Reveal } from "@/components/motion/reveal";

export const metadata = {
  title: "Pricing — Multi-Agent Platform",
  description:
    "One-time pricing. $10 for the Basic license, $15 to upgrade to Pro. No subscriptions, no per-seat fees.",
};

export default function PricingPage(): React.ReactElement {
  return (
    <>
      <Section rhythm="loose" className="pb-12">
        <SectionHeader
          as="h1"
          eyebrow="Pricing"
          title="Two prices. One-time. That's it."
          lede="Bring your own model keys, run on your own machine, own the install forever. No subscriptions, no per-seat tax, no usage metering. Pro adds the ability to publish marketplace listings — you keep 83% of every sale, settled through Stripe."
        />
      </Section>

      <Section rhythm="tight" className="pt-0">
        {/* Both cards are marked data-reveal, so this Reveal is load-bearing —
            see the note on PricingCard. */}
        <Reveal stepMs={110} travel={18}>
          <div className="grid max-w-3xl grid-cols-1 gap-6 md:grid-cols-2">
            <PricingCard
              name="Basic"
              price={10}
              priceSuffix="one-time"
              tagline="Everything you need to build, run and schedule multi-agent workflows on your own machine."
              features={[
                { label: "Self-hosted, runs natively on your machine", included: true },
                { label: "Unlimited agents and workflows", included: true },
                { label: "Visual workflow builder", included: true },
                { label: "Cron and webhook triggers", included: true },
                { label: "Live event stream and monitoring dashboard", included: true },
                { label: "Bring your own model keys — Anthropic, OpenAI, Gemini, Ollama, OpenRouter", included: true },
                { label: "Publish on the marketplace", included: false },
                { label: "Marketplace creator payouts", included: false },
              ]}
              cta={{ label: "Get Basic", href: "/sign-in" }}
            />

            <PricingCard
              name="Pro"
              price={15}
              pricePrefix="+$"
              priceSuffix="additional, one-time"
              tagline="Adds the ability to sell your agent and workflow templates on the marketplace."
              highlight
              features={[
                { label: "Everything in Basic", included: true },
                { label: "Publish unlimited marketplace listings", included: true },
                { label: "Keep 83% of every marketplace sale", included: true },
                { label: "Creator payouts through Stripe", included: true },
                { label: "Listing analytics", included: true },
                { label: "Priority new-provider integrations", included: true },
                { label: "Lock-in", included: false },
                { label: "Per-seat fees", included: false },
              ]}
              cta={{ label: "Get Pro", href: "/sign-in" }}
            />
          </div>
        </Reveal>
      </Section>

      <Section rule>
        <Stack gap="xl">
          <SectionHeader eyebrow="FAQ" title="Common questions." />

          <Reveal stepMs={60} travel={12}>
            <div className="grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-2">
              <Faq
                q="Is this really a one-time purchase?"
                a="Yes. No subscriptions, no usage charges, no per-seat fees. You buy the license and you keep it. Updates are included for the lifetime of the major version."
              />
              <Faq
                q="What about model costs?"
                a="You bring your own keys. Anthropic, OpenAI, Gemini, OpenRouter and a local Ollama install are all supported, and each agent can use a different one. We never see your tokens."
              />
              <Faq
                q="What is the marketplace cut?"
                a="17%. You keep 83% of every sale. Payouts run through Stripe Connect, straight to your bank on your own schedule."
              />
              <Faq
                q="Can I upgrade from Basic to Pro later?"
                a="Yes, $15 at any time. Your install is converted in place — no migration and no reinstall."
              />
              <Faq
                q="Do you offer refunds?"
                a="14 days, no questions asked. If it does not fit, just ask. You keep access until the refund processes."
              />
              <Faq
                q="Is the source open?"
                a="Every dependency is open source. The platform itself is source-available to license holders: you can read and modify everything you run, you just cannot redistribute it as a competing product."
              />
            </div>
          </Reveal>
        </Stack>
      </Section>
    </>
  );
}

function Faq({ q, a }: { q: string; a: string }): React.ReactElement {
  return (
    <div data-reveal>
      <h3 className="font-display text-base font-semibold tracking-tightest">{q}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted">{a}</p>
    </div>
  );
}
