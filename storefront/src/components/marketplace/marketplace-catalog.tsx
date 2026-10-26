"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from "react";
import type { ListingShape } from "@/lib/api";
import { ListingRow } from "./listing-row";
import { MarketplaceEmptyState } from "./marketplace-empty-state";
import { MarketplaceHeader } from "./marketplace-header";
import {
  deriveCategories,
  getListingAuthor,
  getListingCategory,
} from "./types";
import styles from "./marketplace.module.css";

interface MarketplaceCatalogProps {
  listings: ListingShape[];
}

export function MarketplaceCatalog({
  listings,
}: MarketplaceCatalogProps): ReactElement {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  // Derive unique categories from listings, including standard targets
  const categories = useMemo(() => deriveCategories(listings), [listings]);

  // Compute counts per category
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cat of categories) {
      counts[cat] = 0;
    }
    for (const item of listings) {
      const cat = getListingCategory(item);
      counts[cat] = (counts[cat] ?? 0) + 1;
    }
    return counts;
  }, [listings, categories]);

  // Keyboard shortcut: pressing '/' anywhere on the page focuses the search input
  useEffect(() => {
    function handleKeyDown(e: globalThis.KeyboardEvent): void {
      const activeEl = document.activeElement;
      const isInput =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        activeEl instanceof HTMLSelectElement;

      if (e.key === "/" && !isInput) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape" && activeEl === searchInputRef.current) {
        if (searchQuery) {
          setSearchQuery("");
        } else {
          searchInputRef.current?.blur();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [searchQuery]);

  // Client-side filtering
  const filteredListings = useMemo(() => {
    return listings.filter((item) => {
      // Category filter
      if (selectedCategory !== "all") {
        const itemCat = getListingCategory(item);
        if (itemCat.toLowerCase() !== selectedCategory.toLowerCase()) {
          return false;
        }
      }

      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const name = (item.name || "").toLowerCase();
        const desc = (item.description || "").toLowerCase();
        const author = getListingAuthor(item).toLowerCase();
        const kind = (
          item.type === "workflow_template" ? "workflow" : "agent"
        ).toLowerCase();

        return (
          name.includes(q) ||
          desc.includes(q) ||
          author.includes(q) ||
          kind.includes(q)
        );
      }

      return true;
    });
  }, [listings, selectedCategory, searchQuery]);

  // Accessible tab navigation
  const tabsList = useMemo(() => ["all", ...categories], [categories]);

  const handleTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, currentTab: string) => {
      const currentIndex = tabsList.indexOf(currentTab);
      if (currentIndex === -1) return;

      let nextIndex = currentIndex;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        nextIndex = (currentIndex + 1) % tabsList.length;
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        nextIndex = (currentIndex - 1 + tabsList.length) % tabsList.length;
      } else if (e.key === "Home") {
        e.preventDefault();
        nextIndex = 0;
      } else if (e.key === "End") {
        e.preventDefault();
        nextIndex = tabsList.length - 1;
      }

      if (nextIndex !== currentIndex) {
        const nextTab = tabsList[nextIndex];
        if (nextTab) {
          setSelectedCategory(nextTab);
          tabRefs.current.get(nextTab)?.focus();
        }
      }
    },
    [tabsList],
  );

  return (
    <div className={styles.catalogRoot}>
      {/* Linear /method style header with mono category index */}
      <MarketplaceHeader
        categories={categories}
        activeCategory={selectedCategory}
        categoryCounts={categoryCounts}
        onSelectCategory={setSelectedCategory}
      />

      {/* Filter bar: segmented tabs left, search input right */}
      <nav
        className={styles.filterBar}
        aria-label="Filter and search marketplace templates"
      >
        <div
          role="tablist"
          aria-label="Filter listings by category"
          className={styles.tabList}
        >
          {tabsList.map((tab) => {
            const isSelected = selectedCategory === tab;
            const label = tab === "all" ? "All" : tab;

            return (
              <button
                key={tab}
                ref={(el) => {
                  if (el) {
                    tabRefs.current.set(tab, el);
                  } else {
                    tabRefs.current.delete(tab);
                  }
                }}
                role="tab"
                id={`tab-${tab}`}
                aria-selected={isSelected}
                aria-controls="marketplace-listings-region"
                tabIndex={isSelected ? 0 : -1}
                className={`${styles.tabButton} ${
                  isSelected ? styles.tabButtonActive : ""
                }`}
                onClick={() => setSelectedCategory(tab)}
                onKeyDown={(e) => handleTabKeyDown(e, tab)}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Search input with '/' key hint */}
        <div className={styles.searchContainer}>
          <label htmlFor="marketplace-search-input" className="sr-only">
            Search marketplace listings
          </label>
          <input
            id="marketplace-search-input"
            ref={searchInputRef}
            type="search"
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={styles.searchInput}
            autoComplete="off"
            spellCheck="false"
          />
          <kbd className={styles.searchKbd} aria-hidden="true">
            /
          </kbd>
        </div>
      </nav>

      {/* Listing count status in mono */}
      <div className={styles.catalogStatusRow}>
        <span className={styles.statusMono}>
          {filteredListings.length}{" "}
          {filteredListings.length === 1 ? "RESULT" : "RESULTS"}
          {selectedCategory !== "all" && ` // CATEGORY: ${selectedCategory.toUpperCase()}`}
          {searchQuery.trim() && ` // QUERY: "${searchQuery.trim()}"`}
        </span>
      </div>

      {/* Listings region */}
      <div
        id="marketplace-listings-region"
        role="region"
        aria-label="Marketplace listings"
        tabIndex={-1}
        className={styles.listingsRegion}
      >
        {listings.length === 0 ? (
          // Designed empty state (when database has zero listings)
          <MarketplaceEmptyState />
        ) : filteredListings.length === 0 ? (
          // Filtered empty state (when search or tab yields zero matches)
          <MarketplaceEmptyState
            category={selectedCategory}
            isFiltered={true}
            onClearFilters={() => {
              setSelectedCategory("all");
              setSearchQuery("");
            }}
          />
        ) : (
          // Hairline rows of listings
          <ul className={styles.listingList}>
            {filteredListings.map((listing) => (
              <ListingRow key={listing.id} listing={listing} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
