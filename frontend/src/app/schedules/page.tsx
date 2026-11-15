"use client";

import * as React from "react";

import { AutomationsView } from "@/components/automations/automations-view";

/** Cron and webhook triggers that start runs without you. */
export default function SchedulesPage(): React.ReactElement {
  return (
    <React.Suspense fallback={null}>
      <AutomationsView />
    </React.Suspense>
  );
}
