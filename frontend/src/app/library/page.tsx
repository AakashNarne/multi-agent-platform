"use client";

import * as React from "react";

import { BrowseView } from "@/components/agents/browse-view";

/**
 * Prebuilt agents you can try before installing. Its own destination rather
 * than a tab under Agents: someone with an empty install needs to FIND this,
 * and a tab on a screen that is currently empty is the one place they will not
 * look.
 */
export default function LibraryPage(): React.ReactElement {
  return (
    <React.Suspense fallback={null}>
      <BrowseView />
    </React.Suspense>
  );
}
