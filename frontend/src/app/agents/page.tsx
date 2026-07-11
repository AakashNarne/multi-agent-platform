"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PrebuiltGallery } from "@/components/agents/prebuilt-gallery";
import { RunConsole, type ConsoleSubject } from "@/components/agents/run-console";
import type { AgentTemplate } from "@/lib/api/types";

export default function AgentsPage(): React.ReactElement {
  const [subject, setSubject] = React.useState<ConsoleSubject | null>(null);

  const onTryTemplate = (template: AgentTemplate): void => {
    setSubject({ kind: "template", template });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted leading-relaxed max-w-2xl">
          The pre-built agent catalog. Try any agent in a preview chat, or add
          it to your collection to edit and run it as your own.
        </p>
        <Button variant="outline" asChild>
          <Link href="/my-agents">
            My agents <ArrowRight strokeWidth={2} />
          </Link>
        </Button>
      </div>

      <PrebuiltGallery onTryTemplate={onTryTemplate} />

      <RunConsole subject={subject} onClose={() => setSubject(null)} />
    </div>
  );
}
