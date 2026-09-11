"use client";

import * as React from "react";

import { YourAgentsView } from "@/components/agents/your-agents-view";

/**
 * The agents this install has configured.
 *
 * This used to be one of three tabs here, with the prebuilt gallery and the
 * tool registry behind the other two. They are now /library and /tools. Views
 * of one subject belong in tabs; separate capabilities belong at separate
 * addresses, or nothing can link to them and the finder cannot offer them.
 */
export default function AgentsPage(): React.ReactElement {
  return (
    <React.Suspense fallback={null}>
      <YourAgentsView />
    </React.Suspense>
  );
}
