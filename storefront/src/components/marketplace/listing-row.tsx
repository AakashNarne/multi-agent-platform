import Link from "next/link";
import type { ReactElement } from "react";
import type { ListingShape } from "@/lib/api";
import { SchematicThumbnail } from "./schematic-thumbnail";
import {
  getListingAuthor,
  getListingPriceDisplay,
  getListingVersion,
} from "./types";
import styles from "./marketplace.module.css";

interface ListingRowProps {
  listing: ListingShape;
}

export function ListingRow({ listing }: ListingRowProps): ReactElement {
  const author = getListingAuthor(listing);
  const version = getListingVersion(listing);
  const kind =
    listing.type === "workflow_template" ? "workflow" : "agent";
  const priceDisplay = getListingPriceDisplay(listing);
  const description =
    listing.description?.trim() ||
    "Self-contained agent template for local runtime.";

  const accessibleLabel = `${listing.name} by ${author} — ${kind}, ${priceDisplay}. ${description}`;

  return (
    <li className={styles.rowContainer}>
      <Link
        href={`/marketplace/${listing.slug}`}
        className={styles.rowLink}
        aria-label={accessibleLabel}
      >
        {/* Schematic thumbnail (draws in on hover/focus) */}
        <div className={styles.rowThumbnail}>
          <SchematicThumbnail seed={listing.id || listing.slug} />
        </div>

        {/* Primary details */}
        <div className={styles.rowContent}>
          <div className={styles.rowHeading}>
            <h3 className={styles.rowTitle}>{listing.name}</h3>
            <span className={styles.rowAuthor}>by @{author}</span>
          </div>

          <p className={styles.rowDescription}>{description}</p>

          {/* Mono metadata row: version · kind · price */}
          <div className={styles.rowMeta}>
            <span className={styles.metaMono}>{version}</span>
            <span className={styles.metaDot} aria-hidden="true">
              ·
            </span>
            <span className={styles.metaMono}>{kind}</span>
            <span className={styles.metaDot} aria-hidden="true">
              ·
            </span>
            <span className={styles.metaPrice}>{priceDisplay}</span>
          </div>
        </div>

        {/* View affordance */}
        <div className={styles.rowAffordance} aria-hidden="true">
          <span className={styles.rowArrow}>→</span>
        </div>
      </Link>
    </li>
  );
}
