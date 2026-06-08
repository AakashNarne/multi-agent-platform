/**
 * Thin server-side helper for the storefront's calls into the backend
 * marketplace API. Uses STOREFRONT_API_URL (server-only env, no NEXT_PUBLIC_)
 * so the backend URL never leaks to the browser.
 */

export interface ListingShape {
  id: string;
  seller_user_id: string;
  type: "agent_template" | "workflow_template";
  name: string;
  slug: string;
  description: string;
  price_cents: number;
  currency: string;
  template_data: Record<string, unknown>;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface OrderShape {
  id: string;
  kind: string;
  listing_id: string | null;
  amount_cents: number;
  currency: string;
  status: string;
  created_at: string;
}

const apiUrl = (): string =>
  process.env.STOREFRONT_API_URL ?? "http://localhost:8000";

export async function listApprovedListings(): Promise<ListingShape[]> {
  const res = await fetch(`${apiUrl()}/api/v1/listings?status=approved&limit=100`, {
    cache: "no-store",
  });
  if (!res.ok) return [];
  return (await res.json()) as ListingShape[];
}

export async function getListingBySlug(slug: string): Promise<ListingShape | null> {
  const res = await fetch(
    `${apiUrl()}/api/v1/listings/by-slug/${encodeURIComponent(slug)}`,
    { cache: "no-store" },
  );
  if (!res.ok) return null;
  return (await res.json()) as ListingShape;
}

export interface CreateOrderInput {
  buyer_email: string;
  buyer_name: string;
  kind: "license_basic" | "license_pro_upgrade" | "marketplace_purchase";
  listing_id?: string;
  currency?: string;
}

export async function createOrder(
  payload: CreateOrderInput,
): Promise<{ order: OrderShape | null; error: string | null }> {
  const res = await fetch(`${apiUrl()}/api/v1/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return { order: null, error: text || `${res.status}` };
  }
  return { order: (await res.json()) as OrderShape, error: null };
}

export function formatPrice(cents: number, currency = "usd"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100);
}
