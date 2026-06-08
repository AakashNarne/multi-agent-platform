import Link from "next/link";

import { Section } from "@/components/section";

interface PageProps {
  searchParams: { ids?: string; paid?: string };
}

export default function ThanksPage({
  searchParams,
}: PageProps): React.ReactElement {
  const ids = (searchParams.ids ?? "").split(",").filter(Boolean);
  const paid = searchParams.paid === "1";

  return (
    <Section className="pt-20 pb-20">
      <div className="max-w-2xl">
        <div className="text-xs font-mono uppercase tracking-wider text-muted mb-4">
          {paid ? "Payment confirmed" : "Order received"}
        </div>
        <h1 className="text-4xl md:text-5xl font-bold">
          {paid ? "Thanks. Payment confirmed." : "Thanks. Your order is queued."}
        </h1>
        <p className="text-sm text-muted mt-6 leading-relaxed">
          {paid ? (
            <>
              We've charged your card and created {ids.length} order
              {ids.length === 1 ? "" : "s"}. Stripe will confirm via webhook
              within a few seconds — for license purchases, your key will
              appear on your account page once the webhook clears.
            </>
          ) : (
            <>
              We've created {ids.length} pending order
              {ids.length === 1 ? "" : "s"} on your account. Stripe isn't
              configured in this install, so no card was charged — orders sit
              at status <span className="font-mono">pending</span> until a
              Stripe key is added.
            </>
          )}
        </p>

        {ids.length > 0 ? (
          <div className="mt-8 border border-foreground/20 p-5">
            <div className="text-xs font-mono uppercase tracking-wider text-muted">
              Order IDs
            </div>
            <ul className="mt-2 space-y-1">
              {ids.map((id) => (
                <li key={id} className="font-mono text-xs text-foreground">
                  {id}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-10 flex gap-3">
          <Link
            href="/marketplace"
            className="bg-foreground text-background px-6 py-3 text-sm font-medium hover:opacity-90"
          >
            Back to marketplace
          </Link>
          <Link
            href="/account"
            className="border border-foreground px-6 py-3 text-sm font-medium hover:bg-foreground hover:text-background"
          >
            View account
          </Link>
        </div>
      </div>
    </Section>
  );
}
