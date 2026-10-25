"use client";

import * as React from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RunDetail } from "@/components/runs/run-detail";
import type { RunRead } from "@/lib/api/types";

import styles from "./run-dialog.module.css";

/**
 * The run detail, hosted in a dialog.
 *
 * The runs route shows `RunDetail` beside the list. The agent console has no
 * second column to put it in, so there it opens over the top. One
 * implementation, two hosts.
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
      <DialogContent className={styles.surface}>
        <DialogHeader className="sr-only">
          <DialogTitle>Run {run?.id.slice(0, 8) ?? ""}</DialogTitle>
          <DialogDescription>What this run did, step by step.</DialogDescription>
        </DialogHeader>
        <RunDetail run={run} />
      </DialogContent>
    </Dialog>
  );
}
