import { CountUp } from "@/components/motion/count-up";
import { DrawRule } from "@/components/motion/draw-rule";
import { Reveal } from "@/components/motion/reveal";
import { Scrub } from "@/components/motion/scrub";

/**
 * Every motion primitive in the vocabulary, in one strip, so the direction is
 * judged moving rather than as a screenshot: a staggered scroll reveal, a rule
 * that draws itself, counters, and one element scrubbed by scroll position
 * instead of by a clock.
 */
export function MotionStrip(): React.ReactElement {
  return (
    <div>
      <div className="lab-mono mb-6 text-xs uppercase tracking-wider text-muted">
        Motion
      </div>

      <DrawRule className="mb-10 text-accent" weight={2} />

      <Reveal className="grid gap-8 sm:grid-cols-3" stepMs={90}>
        <Figure
          value={<CountUp to={17} suffix="%" />}
          label="Platform fee on marketplace sales"
        />
        <Figure
          value={<CountUp to={10} prefix="$" />}
          label="Basic licence, once, per install"
        />
        <Figure
          value={<CountUp to={41.68} decimals={2} suffix="s" />}
          label="Median workflow run, six nodes"
        />
      </Reveal>

      <div className="mt-12">
        <div className="lab-mono mb-3 flex items-baseline justify-between text-xs uppercase tracking-wider text-muted">
          <span>Scroll-scrubbed</span>
          <span>tied to position, not to a clock</span>
        </div>
        <Scrub className="h-1 w-full bg-border" />
      </div>
    </div>
  );
}

function Figure({
  value,
  label,
}: {
  value: React.ReactNode;
  label: string;
}): React.ReactElement {
  return (
    <div data-reveal className="border-t border-border pt-4">
      <div className="lab-display text-5xl font-bold leading-none tracking-[-0.03em]">
        {value}
      </div>
      <div className="mt-3 text-sm leading-relaxed text-muted">{label}</div>
    </div>
  );
}
