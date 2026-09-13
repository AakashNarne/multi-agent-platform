"use client";

import * as React from "react";

/**
 * A titled block. Semantics only — the visual treatment was removed in the
 * design reset, so this is a <section> with an optional header.
 */

export function PaneTitle({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return <span>{children}</span>;
}

// `title` is widened from the DOM attribute (string) to a node, so a pane
// header can carry a mark or a count beside its name.
interface PaneProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  /** Left-hand label in the header. Omit for a bare section. */
  title?: React.ReactNode;
  /** Right-hand slot: counts, filters, controls. */
  meta?: React.ReactNode;
}

export const Pane = React.forwardRef<HTMLElement, PaneProps>(
  ({ title, meta, children, ...props }, ref) => (
    <section ref={ref} {...props}>
      {title !== undefined || meta !== undefined ? (
        <header>
          {typeof title === "string" ? <PaneTitle>{title}</PaneTitle> : title}
          {meta !== undefined ? <div>{meta}</div> : null}
        </header>
      ) : null}
      <div>{children}</div>
    </section>
  ),
);
Pane.displayName = "Pane";

/** A titled block inside a pane. */
export function PaneSection({
  label,
  meta,
  children,
}: {
  label: string;
  meta?: React.ReactNode;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <section>
      <div>
        <PaneTitle>{label}</PaneTitle>
        {meta !== undefined ? <span>{meta}</span> : null}
      </div>
      {children}
    </section>
  );
}
