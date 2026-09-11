"use client";

import * as React from "react";

import { ChartsView } from "@/components/activity/charts-view";

/** Throughput, spend and failure rate over time. */
export default function InsightsPage(): React.ReactElement {
  return (
    <React.Suspense fallback={null}>
      <ChartsView />
    </React.Suspense>
  );
}
