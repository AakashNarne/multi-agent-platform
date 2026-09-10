import type { ReactNode } from "react";
import { Bot, Network, Zap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { MotionStrip } from "@/components/lab/motion-strip";
import { TypeSpecimen } from "@/components/lab/type-specimen";

/**
 * One complete direction, rendered against the real landing copy: hero,
 * three-up, card, data row, motion strip, type specimen. Everything below the
 * hero is shared, so the only thing being compared between treatments is the
 * palette and the hero's composition.
 */
export function Treatment({
  direction,
  name,
  note,
  hero,
}: {
  direction: "a" | "b" | "c";
  name: string;
  note: string;
  hero: ReactNode;
}): React.ReactElement {
  return (
    <section data-direction={direction} className="border-b-[6px] border-border">
      <div className="border-b border-border bg-[hsl(var(--surface))]">
        <div className="container flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3">
          <span className="lab-mono text-xs uppercase tracking-[0.2em] text-accent">
            {direction}
          </span>
          <span className="lab-display text-lg font-semibold">{name}</span>
          <span className="text-sm text-muted">{note}</span>
        </div>
      </div>

      {hero}

      <div className="container border-t border-border py-20">
        <Reveal className="grid gap-12 md:grid-cols-3 md:gap-16">
          <ValueProp
            icon={<Bot />}
            title="Visual agent builder"
            body="Form-driven create and edit, a tool picker covering web fetch, a Python sandbox and SQL, plus memory and model settings. Live event tail when you run one."
          />
          <ValueProp
            icon={<Network />}
            title="Workflow DAGs"
            body="A React Flow canvas. Drag agents in, connect them with conditional edges, and a shared scratchpad threads each output into the next node."
          />
          <ValueProp
            icon={<Zap />}
            title="Triggers and scheduler"
            body="Cron schedules and webhook entry points out of the box. The scheduler runs in-process; webhook tokens are generated server-side."
          />
        </Reveal>
      </div>

      <div className="container grid gap-10 border-t border-border py-20 md:grid-cols-2">
        <ListingCard />
        <RunTable />
      </div>

      <div className="container border-t border-border py-20">
        <MotionStrip />
      </div>

      <div className="container border-t border-border py-20">
        <TypeSpecimen />
      </div>
    </section>
  );
}

function ValueProp({
  icon,
  title,
  body,
}: {
  icon: ReactNode;
  title: string;
  body: string;
}): React.ReactElement {
  return (
    <div data-reveal>
      <div className="lab-radius mb-5 inline-flex size-10 items-center justify-center border border-foreground">
        {icon}
      </div>
      <div className="lab-display text-lg font-semibold">{title}</div>
      <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
    </div>
  );
}

/** A marketplace listing — the densest card the storefront actually ships. */
function ListingCard(): React.ReactElement {
  return (
    <div className="lab-radius flex flex-col border border-border bg-[hsl(var(--surface))] p-6">
      <div className="lab-mono mb-4 flex items-center justify-between text-xs uppercase tracking-wider">
        <span className="text-muted">Workflow template</span>
        <span className="text-accent">Pro creator</span>
      </div>
      <div className="lab-display text-2xl font-semibold leading-tight">
        Inbox triage and reply drafting
      </div>
      <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">
        Four agents: a classifier, a research pass over your own vector memory,
        a drafter, and a reviewer that refuses anything it cannot cite. Ships
        with a cron trigger and a webhook.
      </p>
      <div className="mt-6 flex items-baseline justify-between">
        <span className="lab-display text-3xl font-bold tracking-[-0.02em]">$24</span>
        <Button variant="accent" className="lab-radius">
          Add to cart
        </Button>
      </div>
    </div>
  );
}

/** A data row, where the status colours have to survive the accent choice. */
function RunTable(): React.ReactElement {
  const rows: Array<[string, string, string, "ok" | "run" | "fail"]> = [
    ["a41f9c2e", "Inbox triage", "18,402", "ok"],
    ["7b02d5aa", "Weekly digest", "6,118", "run"],
    ["c9e17f30", "Lead enrichment", "2,940", "fail"],
    ["11d4ba8c", "Docs indexer", "44,860", "ok"],
  ];

  return (
    <div className="lab-radius border border-border">
      <div className="lab-mono flex items-center justify-between border-b border-border px-4 py-3 text-xs uppercase tracking-wider text-muted">
        <span>Recent runs</span>
        <span>tokens</span>
      </div>
      <div className="lab-mono text-sm">
        {rows.map(([id, name, tokens, state]) => (
          <div
            key={id}
            className="flex items-center gap-4 border-b border-border/60 px-4 py-3 last:border-b-0"
          >
            <StateDot state={state} />
            <span className="text-muted">{id}</span>
            <span className="flex-1 truncate">{name}</span>
            <span className="tabular-nums">{tokens}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StateDot({ state }: { state: "ok" | "run" | "fail" }): React.ReactElement {
  const cls =
    state === "ok"
      ? "bg-muted"
      : state === "run"
        ? "bg-accent"
        : "bg-destructive";
  return <span className={`size-2 shrink-0 ${cls}`} aria-label={state} />;
}
