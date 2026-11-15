import * as React from "react";

export function Table(
  props: React.TableHTMLAttributes<HTMLTableElement>,
): React.ReactElement {
  return <table {...props} />;
}

export function THead(
  props: React.HTMLAttributes<HTMLTableSectionElement>,
): React.ReactElement {
  return <thead {...props} />;
}

export function TBody(
  props: React.HTMLAttributes<HTMLTableSectionElement>,
): React.ReactElement {
  return <tbody {...props} />;
}

export function TR(
  props: React.HTMLAttributes<HTMLTableRowElement>,
): React.ReactElement {
  return <tr {...props} />;
}

/** `numeric` is accepted and ignored — it only ever selected an alignment. */
export function TH({
  numeric: _numeric,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement> & {
  numeric?: boolean;
}): React.ReactElement {
  return <th scope="col" {...props} />;
}

export function TD({
  numeric: _numeric,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement> & {
  numeric?: boolean;
}): React.ReactElement {
  return <td {...props} />;
}
