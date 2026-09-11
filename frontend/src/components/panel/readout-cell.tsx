"use client";

import * as React from "react";

/**
 * One cell of a readout column — the figures printed beside a large figure
 * (a `Matrix`'s relation, a `Fold`'s field). Larger and looser than `Readout`,
 * which is a label/value pair inside a dense form or detail pane.
 *
 * Everything a canvas encodes is also printed here, which is what lets the
 * canvas itself be `aria-hidden`: no number is available only to someone who
 * can see it.
 */
export function InstrumentReadout({
  label,
  value,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="flex min-w-0 flex-col justify-center gap-0.5 border-b border-faint px-4 py-2.5 last:border-b-0 max-lg:even:border-l">
      <span className="truncate font-mono text-label uppercase text-metadata">
        {label}
      </span>
      <span className="font-mono text-section tabular-nums text-foreground">
        {value}
      </span>
      {hint !== undefined ? (
        <span className="truncate font-mono text-label text-metadata">
          {hint}
        </span>
      ) : null}
    </div>
  );
}
