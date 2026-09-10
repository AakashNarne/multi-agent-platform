"use client";

import * as React from "react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RunDetail } from "@/components/runs/run-detail";
import type { RunRead } from "@/lib/api/types";

/**
 * The run detail pane, hosted in a dialog.
 *
 * The runs route shows `RunDetail` side by side with the list, which is the
 * arrangement this direction wants. The agent console has no second column to
 * put it in — it is already a conversation surface with its own history strip
 * — so there it opens over the top. One implementation, two hosts.
 */
export function RunDialog({
  run,
  onClose,
}: {
  run: RunRead | null;
  onClose: () => void;
}): React.ReactElement {
  return (
    <Dialog open={run !== null} onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="h-[80dvh] max-w-3xl gap-0 p-0">
        <DialogHeader className="sr-only">
          <DialogTitle>Run {run?.id.slice(0, 8) ?? ""}</DialogTitle>
        </DialogHeader>
        <div className="min-h-0 flex-1">
          <RunDetail run={run} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
