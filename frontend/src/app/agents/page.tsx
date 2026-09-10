"use client";

import * as React from "react";

import { BrowseView } from "@/components/agents/browse-view";
import { ToolsView } from "@/components/agents/tools-view";
import { YourAgentsView } from "@/components/agents/your-agents-view";
import { RouteTabs, useTabParam, type RouteTab } from "@/components/panel/route-tabs";

/**
 * Agents: the ones this install has, the gallery they come from, and what an
 * agent is able to do.
 *
 * Three sidebar entries used to point here — "Agents" (the gallery), "My
 * agents" (the list) and "Tools" (the capability reference). They are three
 * views of one subject, and splitting them across the navigation is what made
 * a new user hunt for the thing they had just created.
 */

const TABS: readonly RouteTab[] = [
  { id: "yours", label: "Yours" },
  { id: "browse", label: "Browse" },
  { id: "tools", label: "What agents can do" },
];

function AgentsTabs(): React.ReactElement {
  const [tab, setTab] = useTabParam(TABS);

  return (
    <div className="flex min-h-full flex-col">
      <RouteTabs tabs={TABS} value={tab} hue={2} onChange={setTab} />
      {tab === "browse" ? <BrowseView /> : null}
      {tab === "tools" ? <ToolsView /> : null}
      {tab === "yours" ? <YourAgentsView /> : null}
    </div>
  );
}

export default function AgentsPage(): React.ReactElement {
  // useSearchParams needs a boundary for the prerender pass; the fallback is
  // never seen in practice because the shell is client-rendered.
  return (
    <React.Suspense fallback={null}>
      <AgentsTabs />
    </React.Suspense>
  );
}
