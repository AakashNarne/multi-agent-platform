import Link from "next/link";
import type { ReactElement } from "react";
import { EmptyTrayDrawing } from "./empty-tray-drawing";
import styles from "./marketplace.module.css";

interface MarketplaceEmptyStateProps {
  category?: string;
  isFiltered?: boolean;
  onClearFilters?: () => void;
}

export function MarketplaceEmptyState({
  category,
  isFiltered = false,
  onClearFilters,
}: MarketplaceEmptyStateProps): ReactElement {
  if (isFiltered) {
    return (
      <div className={styles.filteredEmptyState}>
        <div className={styles.filteredEmptyEyebrow}>00 / NO MATCH</div>
        <h2 className={styles.filteredEmptyTitle}>No listings found.</h2>
        <p className={styles.filteredEmptyText}>
          {category && category !== "all"
            ? `No templates currently match your search criteria in the "${category}" category.`
            : "No templates currently match your search query."}
        </p>
        {onClearFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className={styles.clearFilterButton}
          >
            Clear filters
          </button>
        )}
      </div>
    );
  }

  return (
    <section
      className={styles.emptyStateSection}
      aria-labelledby="empty-state-title"
    >
      <div className={styles.emptyPlateHeader}>
        <span className={styles.emptyPlateMono}>
          REGISTRY STATE // REPOSITORY VACANT
        </span>
        <span className={styles.emptyPlateIndex}>[00 ARTIFACTS APPROVED]</span>
      </div>

      <div className={styles.emptyPlateGrid}>
        {/* Left side: Technical isometric line drawing */}
        <div className={styles.emptyPlateIllustration}>
          <EmptyTrayDrawing />
        </div>

        {/* Right side: Asymmetric editorial content */}
        <div className={styles.emptyPlateContent}>
          <div className={styles.emptyPlateEyebrow}>00 / VACANT SHELF</div>
          <h2 id="empty-state-title" className={styles.emptyPlateTitle}>
            Nothing here yet.
          </h2>
          <p className={styles.emptyPlateCopy}>
            Creators with a Pro license can publish their agent configurations
            and workflow graphs here. Every template installs on your own
            computer, runs with local models or cloud providers, and can be
            modified freely. Creators keep 83% of every sale.
          </p>

          <div className={styles.emptyPlateActions}>
            <Link
              href="/pricing#download"
              className={styles.emptyActionPrimary}
            >
              Download free
            </Link>
            <Link
              href="/pricing#pro"
              className={styles.emptyActionSecondary}
            >
              How selling works <span aria-hidden="true">→</span>
            </Link>
          </div>

          <dl className={styles.emptySpecSheet}>
            <div className={styles.emptySpecItem}>
              <dt className={styles.emptySpecLabel}>01 RUNTIME</dt>
              <dd className={styles.emptySpecVal}>
                Local by default · Ollama / Claude / OpenAI
              </dd>
            </div>
            <div className={styles.emptySpecItem}>
              <dt className={styles.emptySpecLabel}>02 PRICING</dt>
              <dd className={styles.emptySpecVal}>
                Buy once · Install on your computer · Keep forever
              </dd>
            </div>
            <div className={styles.emptySpecItem}>
              <dt className={styles.emptySpecLabel}>03 REVENUE</dt>
              <dd className={styles.emptySpecVal}>
                83% creator payout · 17% platform fee
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
