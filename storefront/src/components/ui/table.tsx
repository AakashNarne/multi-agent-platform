import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A data table.
 *
 * `Table` renders its own `overflow-x-auto` wrapper, which is the reason it
 * exists: the three admin subpages and /account each hand-rolled a table, and
 * none of them scrolled, so a narrow viewport pushed the whole page sideways.
 * The scroll now belongs to the table, never to the body.
 */
export function Table({
  className,
  ...props
}: React.TableHTMLAttributes<HTMLTableElement>): React.ReactElement {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn("w-full border-collapse text-sm", className)} {...props} />
    </div>
  );
}

export function THead({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>): React.ReactElement {
  return <thead className={cn("border-b border-border", className)} {...props} />;
}

export function TBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>): React.ReactElement {
  return <tbody className={cn("divide-y divide-border", className)} {...props} />;
}

export function TR({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement>): React.ReactElement {
  return <tr className={className} {...props} />;
}

/**
 * `numeric` right-aligns and switches on tabular figures, so a column of
 * amounts lines up on the decimal instead of ragging.
 */
export function TH({
  className,
  numeric,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }): React.ReactElement {
  return (
    <th
      scope="col"
      className={cn(
        "px-3 py-2.5 text-left font-mono text-xs font-medium uppercase tracking-wider text-muted",
        numeric ? "text-right tabular-nums" : null,
        className,
      )}
      {...props}
    />
  );
}

export function TD({
  className,
  numeric,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }): React.ReactElement {
  return (
    <td
      className={cn("px-3 py-3 align-middle", numeric ? "text-right tabular-nums" : null, className)}
      {...props}
    />
  );
}
