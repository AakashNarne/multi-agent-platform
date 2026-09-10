import Link from "next/link";

import { Eyebrow } from "@/components/layout/section-header";
import { cn } from "@/lib/utils";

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
    <div className="flex flex-wrap items-center gap-2">
      <Eyebrow className="mr-2">Filter</Eyebrow>
      {filters.map((f) => {
        const isActive = active === f;
        return (
          <Link
            key={f}
            href={f === "all" ? basePath : `${basePath}?status=${f}`}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "rounded-md border px-3 py-1 font-mono text-xs uppercase tracking-wider transition-colors duration-standard ease-morph",
              isActive
                ? "border-foreground bg-foreground text-background"
                : "border-border text-muted hover:border-foreground/50 hover:text-foreground",
            )}
          >
            {f}
          </Link>
        );
      })}
    </div>
  );
}
