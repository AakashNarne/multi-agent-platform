"use client";

import * as React from "react";

/**
 * A labelled value and its share of the whole.
 *
 * The bar itself was visual and was removed in the design reset; the label and
 * the figure it annotated are data, so they stay as text. `barClassName` is
 * accepted and ignored.
 */
export function Meter({
  label,
  value,
  max,
  figure,
}: {
  label: React.ReactNode;
  value: number;
  /** The largest value in the set. */
  max: number;
  barClassName?: string;
  /** Overrides the right-hand figure when it is not just `value`. */
  figure?: React.ReactNode;
}): React.ReactElement {
  return (
    <div>
      <span>{label}</span>{" "}
      <span>
        {figure ?? value.toLocaleString()} of {max.toLocaleString()}
      </span>
    </div>
  );
}
