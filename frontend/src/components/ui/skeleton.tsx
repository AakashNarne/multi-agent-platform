import { cx } from "@/lib/css";
import styles from "./skeleton.module.css";

/** Loading placeholder: a faint bar with a slow sweep (stilled under reduced motion). */
export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return <div aria-hidden="true" className={cx(styles.skeleton, className)} {...props} />;
}
