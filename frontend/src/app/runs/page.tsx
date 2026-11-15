"use client";

import * as React from "react";

import { RunsView } from "@/components/activity/runs-view";

/** Every execution, live and historical, with its transcript. */
export default function RunsPage(): React.ReactElement {
  return (
    <React.Suspense fallback={null}>
      <RunsView />
    </React.Suspense>
  );
}
