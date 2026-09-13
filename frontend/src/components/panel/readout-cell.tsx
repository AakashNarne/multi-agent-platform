"use client";

import * as React from "react";

/**
 * One cell of a readout column: a label, its figure, and an optional hint.
 * Text only since the design reset.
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
    <div>
      <span>{label}</span> <span>{value}</span>
      {hint !== undefined ? <span> {hint}</span> : null}
    </div>
  );
}
