// Storefront-side admin helpers. The backend gate (Depends(require_admin_email))
// expects an `X-Admin-Email` header whose value matches one of the entries in
// the backend's `ADMIN_EMAILS` env var. The storefront proxies admin calls
// and adds that header from the signed-in NextAuth session so the email
// never has to be visible to the browser.

import { auth } from "../../auth";

export const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const STOREFRONT_API_URL =
  process.env.STOREFRONT_API_URL ?? "http://localhost:8000";

export interface AdminSession {
  email: string;
}

/** Resolve the signed-in admin's email, or null if the visitor isn't an admin. */
export async function getAdminSession(): Promise<AdminSession | null> {
  const session = await auth();
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) return null;
  if (!ADMIN_EMAILS.includes(email)) return null;
  return { email };
}

/** Fetch wrapper that injects X-Admin-Email and routes to the local backend. */
export async function adminFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("forbidden");
  }
  const res = await fetch(`${STOREFRONT_API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Admin-Email": session.email,
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`backend_${res.status}: ${text}`);
  }
  return (await res.json()) as T;
}

// --- Type duplicates from backend schemas (keep in sync with app/schemas/admin.py)

export interface AdminStats {
  total_users: number;
  total_orders: number;
  paid_orders: number;
  refunded_orders: number;
  failed_orders: number;
  pending_orders: number;
  total_revenue_cents: number;
  active_licenses: number;
  listings_pending: number;
  listings_approved: number;
  listings_rejected: number;
}

export interface AdminListing {
  id: string;
  seller_user_id: string;
  type: string;
  name: string;
  slug: string;
  description: string;
  price_cents: number;
  currency: string;
  status: "draft" | "pending" | "approved" | "rejected";
  template_data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface AdminOrder {
  id: string;
  buyer_user_id: string;
  kind: string;
  listing_id: string | null;
  license_id: string | null;
  amount_cents: number;
  currency: string;
  status: "pending" | "paid" | "refunded" | "failed";
  stripe_payment_intent_id: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  role: "user" | "admin";
  stripe_customer_id: string | null;
  stripe_connect_account_id: string | null;
  stripe_connect_onboarded: boolean;
  created_at: string;
  updated_at: string;
}
