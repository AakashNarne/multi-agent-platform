"use client";

import * as React from "react";

import { ToolsView } from "@/components/agents/tools-view";

/** The capability registry: what an agent can be granted, and who holds it. */
export default function ToolsPage(): React.ReactElement {
  return (
    <React.Suspense fallback={null}>
      <ToolsView />
    </React.Suspense>
  );
}
