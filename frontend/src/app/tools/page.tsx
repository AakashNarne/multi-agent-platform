"use client";

import * as React from "react";
import { Wrench } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { InteractiveCard } from "@/components/motion/interactive-card";
import { Reveal } from "@/components/motion/reveal";
import { useTools } from "@/lib/api/hooks";

export default function ToolsPage(): React.ReactElement {
  const { data, isPending, isError, error } = useTools();

  if (isPending) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardContent className="pt-6 text-sm text-destructive">
          Failed to load tools: {error.message}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted leading-relaxed">
        Built-in tools exposed to agents. Grant access by adding a tool&apos;s{" "}
        <span className="font-mono">name</span> to an agent&apos;s{" "}
        <span className="font-mono">tools</span> list.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.map((t, i) => (
          <Reveal key={t.name} index={i}>
            <InteractiveCard tilt className="h-full">
              <div className="p-5 h-full flex flex-col">
                <div className="flex items-center gap-2 mb-2">
                  <Wrench className="size-4 text-muted shrink-0" strokeWidth={1.75} />
                  <div className="font-mono text-sm text-accent">{t.name}</div>
                </div>
                <p className="text-sm text-muted leading-relaxed flex-1">
                  {t.description}
                </p>
                <details className="mt-3">
                  <summary className="text-xs text-muted cursor-pointer hover:text-foreground select-none">
                    show schema
                  </summary>
                  <pre className="font-mono text-xs bg-canvas border border-faint p-3 mt-2 overflow-x-auto rounded-md">
                    {JSON.stringify(t.parameters, null, 2)}
                  </pre>
                </details>
              </div>
            </InteractiveCard>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
