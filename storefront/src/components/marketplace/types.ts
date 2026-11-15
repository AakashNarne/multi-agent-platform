import { formatPrice, type ListingShape } from "@/lib/api";

export const DEFAULT_CATEGORIES = [
  "Research",
  "Writing",
  "Data",
  "Automation",
] as const;

export type Category = (typeof DEFAULT_CATEGORIES)[number] | string;

/**
 * Deterministically derives or extracts a primary category for a listing.
 */
export function getListingCategory(listing: ListingShape): string {
  const data = listing.template_data ?? {};

  if (typeof data.category === "string" && data.category.trim()) {
    return data.category.trim();
  }

  if (Array.isArray(data.tags) && data.tags.length > 0) {
    const firstTag = data.tags[0];
    if (typeof firstTag === "string" && firstTag.trim()) {
      return firstTag.trim();
    }
  }

  // Fallback to text matching on listing name / description
  const text = `${listing.name} ${listing.description}`.toLowerCase();
  if (
    text.includes("research") ||
    text.includes("search") ||
    text.includes("crawl") ||
    text.includes("browse")
  ) {
    return "Research";
  }
  if (
    text.includes("writ") ||
    text.includes("draft") ||
    text.includes("copy") ||
    text.includes("summar") ||
    text.includes("content")
  ) {
    return "Writing";
  }
  if (
    text.includes("data") ||
    text.includes("sql") ||
    text.includes("csv") ||
    text.includes("analytics") ||
    text.includes("db")
  ) {
    return "Data";
  }
  if (
    text.includes("auto") ||
    text.includes("cron") ||
    text.includes("flow") ||
    text.includes("schedule") ||
    text.includes("webhook")
  ) {
    return "Automation";
  }

  return listing.type === "workflow_template" ? "Automation" : "Research";
}

/**
 * Extracts all unique categories from listings, ensuring default categories are included.
 */
export function deriveCategories(listings: ListingShape[]): string[] {
  const unique = new Set<string>();

  for (const cat of DEFAULT_CATEGORIES) {
    unique.add(cat);
  }

  for (const item of listings) {
    const cat = getListingCategory(item);
    if (cat) {
      unique.add(cat);
    }
  }

  return Array.from(unique);
}

/**
 * Extracts author display name from template_data or seller ID.
 */
export function getListingAuthor(listing: ListingShape): string {
  const data = listing.template_data ?? {};
  if (typeof data.author === "string" && data.author.trim()) {
    return data.author.trim();
  }
  if (typeof data.creator === "string" && data.creator.trim()) {
    return data.creator.trim();
  }
  if (typeof data.author_name === "string" && data.author_name.trim()) {
    return data.author_name.trim();
  }
  if (listing.seller_user_id) {
    return listing.seller_user_id.length > 12
      ? `op-${listing.seller_user_id.slice(0, 8)}`
      : listing.seller_user_id;
  }
  return "operator";
}

/**
 * Extracts version string from template_data.
 */
export function getListingVersion(listing: ListingShape): string {
  const data = listing.template_data ?? {};
  if (typeof data.version === "string" && data.version.trim()) {
    return data.version.trim();
  }
  return "v1.0.0";
}

/**
 * Formats price using formatPrice or "$—" if unknown.
 */
export function getListingPriceDisplay(listing: ListingShape): string {
  if (typeof listing.price_cents !== "number" || isNaN(listing.price_cents)) {
    return "$—";
  }
  if (listing.price_cents === 0) {
    return "Free";
  }
  if (listing.price_cents > 0) {
    return formatPrice(listing.price_cents, listing.currency || "usd");
  }
  return "$—";
}
