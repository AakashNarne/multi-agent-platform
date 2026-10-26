import type { ReactElement } from "react";
import styles from "./marketplace.module.css";

interface MarketplaceHeaderProps {
  categories: string[];
  activeCategory: string;
  categoryCounts: Record<string, number>;
  onSelectCategory: (category: string) => void;
}

export function MarketplaceHeader({
  categories,
  activeCategory,
  categoryCounts,
  onSelectCategory,
}: MarketplaceHeaderProps): ReactElement {
  return (
    <header className={styles.header}>
      {/* Left-aligned display column */}
      <div className={styles.headerMain}>
        <div className={styles.headerEyebrow}>
          <span className={styles.headerIndexTag}>03 / MARKETPLACE</span>
          <span className={styles.headerTagDot} aria-hidden="true">
            ·
          </span>
          <span className={styles.headerTagText}>REGISTRY</span>
        </div>
        <h1 className={styles.headerTitle}>Agents other people built.</h1>
        <p className={styles.headerSub}>
          Buy once, install on your own computer, change anything.
        </p>
      </div>

      {/* Right-aligned mono index list (Linear /method style) */}
      <aside
        className={styles.headerIndex}
        aria-label="Category table of contents"
      >
        <div className={styles.indexHeader}>
          <span className={styles.indexTitle}>INDEX // CATEGORIES</span>
          <span className={styles.indexTotal}>[{categories.length}]</span>
        </div>
        <ul className={styles.indexList}>
          {categories.map((cat, idx) => {
            const num = String(idx + 1).padStart(2, "0");
            const count = categoryCounts[cat] ?? 0;
            const isSelected = activeCategory.toLowerCase() === cat.toLowerCase();

            return (
              <li key={cat} className={styles.indexItem}>
                <button
                  type="button"
                  className={`${styles.indexButton} ${
                    isSelected ? styles.indexButtonActive : ""
                  }`}
                  onClick={() =>
                    onSelectCategory(isSelected ? "all" : cat)
                  }
                  aria-pressed={isSelected}
                >
                  <span className={styles.indexNum}>{num}</span>
                  <span className={styles.indexName}>{cat}</span>
                  <span className={styles.indexCount}>{count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>
    </header>
  );
}
