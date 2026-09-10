"use client";

import * as React from "react";

import { AutomationsView } from "@/components/automations/automations-view";

/**
 * Automations: the things that start a run without anyone clicking anything —
 * a schedule, or an incoming web request. Called "triggers" in the API and in
 * the database, and that name stays there; on screen it is the plainer word.
 */
export default function AutomationsPage(): React.ReactElement {
  return <AutomationsView />;
}
