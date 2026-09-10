"use client";

import * as React from "react";

import { PrebuiltGallery } from "@/components/agents/prebuilt-gallery";
import {
  RunConsole,
  type ConsoleSubject,
} from "@/components/agents/run-console";
import type { AgentTemplate } from "@/lib/api/types";

export function BrowseView(): React.ReactElement {
  const [subject, setSubject] = React.useState<ConsoleSubject | null>(null);

  const onTryTemplate = (template: AgentTemplate): void => {
    setSubject({ kind: "template", template });
  };

  return (
    <>
      <PrebuiltGallery onTryTemplate={onTryTemplate} />
      <RunConsole subject={subject} onClose={() => setSubject(null)} />
    </>
  );
}
