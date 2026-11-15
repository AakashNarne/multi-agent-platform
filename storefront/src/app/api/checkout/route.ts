import { NextResponse } from "next/server";

import { createOrder, type CreateOrderInput } from "@/lib/api";

/**
 * Browser → Next.js server → FastAPI. Done this way so STOREFRONT_API_URL
 * (which can point at a loopback-only backend in production) never leaks to
 * the client and we keep a single point to layer in CSRF / rate-limiting
 * later.
 */
export async function POST(req: Request): Promise<Response> {
  let body: CreateOrderInput;
  try {
    body = (await req.json()) as CreateOrderInput;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const { order, error } = await createOrder(body);
  if (error !== null || order === null) {
    return NextResponse.json({ error: error ?? "unknown" }, { status: 502 });
  }
  return NextResponse.json(order);
}
