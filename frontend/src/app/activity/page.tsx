"use client";

import * as React from "react";

import { ChartsView } from "@/components/activity/charts-view";
import { RunsView } from "@/components/activity/runs-view";
import { RouteTabs, useTabParam, type RouteTab } from "@/components/panel/route-tabs";

/**
 * Activity: what has run, and what the pattern of running looks like.
 *
 * `/runs` and `/monitoring` were the same subject at two zoom levels, and
 * keeping them apart meant an operator checking "did that work?" had to know
 * which of two names answered the question.
 */

const TABS: readonly RouteTab[] = [
  { id: "runs", label: "Runs" },
  { id: "charts", label: "Charts" },
];

function ActivityTabs(): React.ReactElement {
  const [tab, setTab] = useTabParam(TABS);

  return (
    <div className="flex min-h-full flex-col">
      <RouteTabs tabs={TABS} value={tab} hue={4} onChange={setTab} />
      {tab === "charts" ? <ChartsView /> : <RunsView />}
    </div>
  );
}

export default function ActivityPage(): React.ReactElement {
  return (
    <React.Suspense fallback={null}>
      <ActivityTabs />
    </React.Suspense>
  );
}
