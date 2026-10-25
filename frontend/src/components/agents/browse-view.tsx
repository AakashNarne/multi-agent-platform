"use client";

import * as React from "react";

import { LibraryTrySheet } from "@/components/agents/library-try-sheet";
import { PrebuiltGallery, useTemplateInstaller } from "@/components/agents/prebuilt-gallery";
import type { AgentTemplate } from "@/lib/api/types";

export function BrowseView(): React.ReactElement {
  const [subject, setSubject] = React.useState<AgentTemplate | null>(null);
  const installer = useTemplateInstaller();

  return (
    <>
      <PrebuiltGallery onTryTemplate={setSubject} installer={installer} />
      <LibraryTrySheet template={subject} installer={installer} onClose={() => setSubject(null)} />
    </>
  );
}
