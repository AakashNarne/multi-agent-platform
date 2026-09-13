"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

import { destinationFor } from "@/lib/nav/destinations";
import { useHealth, useRuns, useSchedulerStatus } from "@/lib/api/hooks";


/**
 * The status rail: where you are, and whether the machine underneath is
 * working. Both halves earn their place — the left tells you the name and
 * purpose of the screen you are on (the blurb is the same one the finder and
 * the sidebar tooltip show, so the app describes each screen identically
 * wherever you meet it), and the right is the install's vital signs.
 *
 * The vitals are here rather than on the Overview screen because "is the
 * backend up" is the question you have while looking at something ELSE — an
 * empty list is ambiguous until you know whether the backend answered.
 */
export function Rail(): React.ReactElement {
  const pathname = usePathname();
  const here = destinationFor(pathname);

  const health = useHealth();
  const scheduler = useSchedulerStatus();
  const running = useRuns({ status: "running", limit: 20 });

  const backendUp = health.isSuccess;
  const activeRuns = running.data?.length ?? 0;

  return (
    <header>
      <span>{here?.label ?? "Agent Platform"}</span>{" "}
      {here === undefined ? null : <span>{here.blurb}</span>}
      <span>
        <span>
          <span>{backendUp ? "ok" : "failed"}</span>{" "}
          <span>backend {backendUp ? "ok" : "down"}</span>
        </span>{" "}
        <span>
          <span>{activeRuns > 0 ? "running" : "idle"}</span>{" "}
          <span>{activeRuns} running</span>
        </span>{" "}
        <span>
          {scheduler.data?.jobs.length ?? 0} scheduled
        </span>
      </span>
    </header>
  );
}
