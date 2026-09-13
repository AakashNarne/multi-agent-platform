/**
 * A loading placeholder. It had a shimmer; the design reset removed it, so
 * this is an empty box that occupies the slot until content arrives.
 */
export function Skeleton(
  props: React.HTMLAttributes<HTMLDivElement>,
): React.ReactElement {
  return <div {...props} />;
}
