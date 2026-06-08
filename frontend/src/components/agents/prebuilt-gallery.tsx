"use client";

import * as React from "react";
import { Check, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { InteractiveCard } from "@/components/motion/interactive-card";
import { Magnetic } from "@/components/motion/magnetic";
import { Reveal } from "@/components/motion/reveal";
import { useAgentTemplates, useInstallTemplate } from "@/lib/api/hooks";
import type { AgentTemplate, Tier } from "@/lib/api/types";

const TIER_LABEL: Record<Tier, string> = {
  free: "Free",
  starter: "Starter",
  pro: "Pro",
};

function TierBadge({ tier }: { tier: Tier }): React.ReactElement {
  const variant = tier === "free" ? "default" : tier === "starter" ? "outline" : "accent";
  return <Badge variant={variant}>{TIER_LABEL[tier]}</Badge>;
}

export function PrebuiltGallery(): React.ReactElement {
  const templates = useAgentTemplates();
  const install = useInstallTemplate();
  const [added, setAdded] = React.useState<Set<string>>(new Set());
  const [pendingId, setPendingId] = React.useState<string | null>(null);

  const onAdd = (t: AgentTemplate): void => {
    setPendingId(t.id);
    install.mutate(t.id, {
      onSettled: () => setPendingId(null),
      onSuccess: () => setAdded((prev) => new Set(prev).add(t.id)),
    });
  };

  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-sm font-semibold tracking-tight">Pre-built agents</h2>
        <span className="font-mono text-[11px] text-muted">agents by us</span>
      </div>
      <p className="max-w-2xl text-xs leading-relaxed text-muted">
        First-party agents included with the app. Add one to get a ready-made,
        editable agent. Free agents run on the local model; Starter and Pro
        unlock better models.
      </p>

      {templates.isPending ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : templates.isError ? (
        <div className="text-xs text-destructive">
          Failed to load pre-built agents: {templates.error.message}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {templates.data.map((t, i) => {
            const isAdded = added.has(t.id);
            const isPending = pendingId === t.id;
            return (
              <Reveal key={t.id} index={i}>
                <InteractiveCard className="flex h-full flex-col gap-3 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                      {t.category}
                    </span>
                    <TierBadge tier={t.min_tier} />
                  </div>

                  <div>
                    <div className="font-semibold">{t.name}</div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">
                      {t.summary}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {t.tools.length > 0 ? (
                      t.tools.map((tool) => (
                        <Badge key={tool} variant="accent" className="font-mono">
                          {tool}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-[11px] text-muted">no tools</span>
                    )}
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                    <span className="font-mono text-[10px] text-muted">
                      model · {t.model_tier}
                    </span>
                    <Magnetic strength={0.3}>
                      <Button
                        size="sm"
                        variant={isAdded ? "outline" : "default"}
                        onClick={() => onAdd(t)}
                        disabled={isPending}
                        aria-label={`Add ${t.name}`}
                      >
                        {isAdded ? <Check strokeWidth={2} /> : <Plus strokeWidth={2} />}
                        {isPending ? "Adding..." : isAdded ? "Added" : "Add"}
                      </Button>
                    </Magnetic>
                  </div>
                </InteractiveCard>
              </Reveal>
            );
          })}
        </div>
      )}
    </section>
  );
}
