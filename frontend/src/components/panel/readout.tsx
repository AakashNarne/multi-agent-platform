"use client";

import * as React from "react";

/**
 * One labelled value. The dotted leader, the mono figures and the arrival
 * sequence were visual and were removed in the design reset.
 *
 * Deliberately a pair of <span>s rather than <dt>/<dd>: most call sites use a
 * Readout on its own rather than inside a ReadoutGroup, and a dt outside a dl
 * is invalid markup.
 */
export function Readout({
  label,
  children,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  /** Accepted and ignored. */
  leader?: boolean;
  /** Accepted and ignored. */
  mono?: boolean;
}): React.ReactElement {
  return (
    <div>
      <span>{label}</span> <span>{children}</span>
    </div>
  );
}

/** A column of readouts. */
export function ReadoutGroup({
  children,
}: {
  children: React.ReactNode;
  /** Accepted and ignored. */
  animateKey?: string | number | null;
}): React.ReactElement {
  return <div>{children}</div>;
}
