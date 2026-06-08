import { NextResponse } from "next/server";

/**
 * Browser → Next.js → FastAPI. Asks the backend to turn a pending Order
 * into a Stripe Payment Intent, returns the client_secret to the storefront.
 */

interface Body {
  order_id: string;
}

interface BackendResponse {
  client_secret: string;
  payment_intent_id: string;
  amount_cents: number;
  currency: string;
}

const apiUrl = (): string =>
  process.env.STOREFRONT_API_URL ?? "http://localhost:8000";

export async function POST(req: Request): Promise<Response> {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const res = await fetch(`${apiUrl()}/api/v1/billing/payment-intent`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ order_id: body.order_id }),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return NextResponse.json(
      { error: text || `${res.status}` },
      { status: 502 },
    );
  }
  return NextResponse.json((await res.json()) as BackendResponse);
}
