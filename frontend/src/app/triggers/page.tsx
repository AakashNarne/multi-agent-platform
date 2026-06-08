"use client";

import * as React from "react";
import { Zap } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { InteractiveCard } from "@/components/motion/interactive-card";
import { Reveal } from "@/components/motion/reveal";
import {
  useSchedulerStatus,
  useTriggers,
  useWorkflows,
} from "@/lib/api/hooks";

export default function TriggersPage(): React.ReactElement {
  const triggers = useTriggers();
  const workflows = useWorkflows();
  const scheduler = useSchedulerStatus();

  const workflowName = (id: string): string => {
    const w = workflows.data?.find((x) => x.id === id);
    return w?.name ?? `${id.slice(0, 8)}...`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted leading-relaxed max-w-2xl">
          Cron and webhook entry points for workflows. This view is read-only;
          create and edit triggers from the dev dashboard at{" "}
          <a
            href="http://localhost:8000/"
            className="underline text-foreground"
          >
            localhost:8000
          </a>{" "}
          to create / edit triggers.
        </p>
        <div className="flex items-center gap-1.5 text-xs text-muted shrink-0">
          <span
            className="relative grid size-2 place-items-center"
            aria-hidden
          >
            {scheduler.data?.running ? (
              <span className="absolute size-2 rounded-full bg-accent animate-ping-soft" />
            ) : null}
            <span
              className={
                scheduler.data?.running
                  ? "relative size-2 rounded-full bg-accent"
                  : "relative size-2 rounded-full bg-muted"
              }
            />
          </span>
          <span className={scheduler.data?.running ? "text-accent font-mono" : "font-mono"}>
            {scheduler.data?.running ? "running" : "stopped"}
          </span>
        </div>
      </div>

      {triggers.isPending ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : triggers.isError ? (
        <Card>
          <CardContent className="pt-6 text-sm text-destructive">
            Failed to load triggers: {triggers.error.message}
          </CardContent>
        </Card>
      ) : triggers.data.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-sm text-muted">
            No triggers yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {triggers.data.map((t, i) => (
            <Reveal key={t.id} index={i}>
              <InteractiveCard>
                <div className="p-5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Zap
                      className="size-4 text-muted shrink-0"
                      strokeWidth={1.75}
                    />
                    <span className="font-semibold">{t.name}</span>
                    <Badge variant="outline">{t.type}</Badge>
                    <Badge variant={t.enabled ? "accent" : "default"}>
                      {t.enabled ? "enabled" : "disabled"}
                    </Badge>
                  </div>
                  <div className="mt-1 font-mono text-xs text-muted">{t.id}</div>
                  <div className="mt-1 text-xs text-muted">
                    workflow:{" "}
                    <span className="font-mono">{workflowName(t.workflow_id)}</span>
                  </div>
                  {t.type === "cron" ? (
                    <div className="mt-1 text-xs text-muted">
                      cron:{" "}
                      <span className="font-mono text-accent">
                        {t.config.expression ?? "n/a"}
                      </span>{" "}
                      · tz:{" "}
                      <span className="font-mono">{t.config.timezone ?? "UTC"}</span>
                    </div>
                  ) : (
                    <div className="mt-1 text-xs text-muted break-all">
                      token:{" "}
                      <span className="font-mono text-accent">
                        {t.webhook_token ?? "n/a"}
                      </span>
                    </div>
                  )}
                  {t.last_fired_at ? (
                    <div className="mt-1 text-xs text-muted">
                      last fired: {new Date(t.last_fired_at).toLocaleString()}
                    </div>
                  ) : null}
                </div>
              </InteractiveCard>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
