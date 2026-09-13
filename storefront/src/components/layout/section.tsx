import type { ReactNode } from "react";

/**
 * A band of the page. The rhythm, measure and top rule were visual and were
 * removed in the design reset; `rhythm`, `rule`, `width` and `bordered` are
 * accepted and ignored.
 */
export function Section({
  children,
  ...props
}: {
  children: ReactNode;
  rhythm?: "tight" | "default" | "loose";
  rule?: boolean;
  width?: "narrow" | "default" | "wide" | "full";
  bordered?: boolean;
  id?: string;
}): React.ReactElement {
  return <section id={props.id}>{children}</section>;
}
