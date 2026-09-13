import * as React from "react";

/**
 * Loading placeholder. The design reset removed the pulse, so this is an empty
 * box that holds no space of its own; it stays `aria-hidden` because it carries
 * no information.
 */
export function Skeleton(
  props: React.HTMLAttributes<HTMLDivElement>,
): React.ReactElement {
  return <div aria-hidden {...props} />;
}
