import Link from "next/link";

import { Eyebrow } from "@/components/layout/section-header";


/**
 * The status filter row above the listings and orders tables.
 *
 * Both pages carried a byte-identical copy of this markup, which is how the
 * two drifted apart in the first place.
 */
export function FilterPills({
  basePath,
  filters,
  active,
}: {
  basePath: string;
  filters: readonly string[];
  /** The current filter; "all" links back to the bare path. */
  active: string;
}): React.ReactElement {
  return (
    <div>
      <Eyebrow>Filter</Eyebrow>
      {filters.map((f) => {
        const isActive = active === f;
        return (
          <Link
            key={f}
            href={f === "all" ? basePath : `${basePath}?status=${f}`}
            aria-current={isActive ? "page" : undefined}
          >
            {f}
          </Link>
        );
      })}
    </div>
  );
}
