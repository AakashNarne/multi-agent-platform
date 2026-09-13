"use client";

/**
 * The opening block of a route: its headline, its lede, its supporting figures
 * and its primary action. The centrepiece slot, the identity hue and the scrim
 * were visual and were removed in the design reset.
 */

import * as React from "react";

import { Band } from "@/components/panel/route";

export interface FoldFigure {
  label: string;
  value: React.ReactNode;
}

export function Fold({
  headline,
  lede,
  figures,
  actions,
}: {
  headline: string;
  lede: React.ReactNode;
  figures?: readonly FoldFigure[];
  actions?: React.ReactNode;
  children?: React.ReactNode;
}): React.ReactElement {
  return (
    <Band>
      <h1>{headline}</h1>
      <p>{lede}</p>

      {figures === undefined || figures.length === 0 ? null : (
        <dl>
          {figures.map((figure) => (
            <div key={figure.label}>
              <dt>{figure.label}</dt>
              <dd>{figure.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {actions === undefined ? null : <div>{actions}</div>}
    </Band>
  );
}

/** The fold's primary action. One per route, and it is the route's verb. */
export function FoldAction({
  children,
  onClick,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>): React.ReactElement {
  return (
    <button type="button" onClick={onClick} {...props}>
      {children}
    </button>
  );
}
