// Proxy POST /api/admin/listings/{id}/approve|reject → backend admin endpoint.
// The backend gate requires X-Admin-Email; we inject it server-side from the
// signed-in NextAuth session so the email never leaves the server.

import { NextResponse } from "next/server";

import { adminFetch, type AdminListing } from "@/lib/admin";

interface Params {
  params: Promise<{ id: string; action: string }>;
}

export async function POST(req: Request, { params }: Params): Promise<Response> {
  const { id, action } = await params;
  if (action !== "approve" && action !== "reject") {
    return NextResponse.json({ error: "unknown_action" }, { status: 400 });
  }
  let body: { note?: string } = {};
  try {
    body = (await req.json()) as { note?: string };
  } catch {
    body = {};
  }
  try {
    const data = await adminFetch<AdminListing>(
      `/api/v1/admin/listings/${id}/${action}`,
      { method: "POST", body: JSON.stringify({ note: body.note ?? "" }) },
    );
    return NextResponse.json(data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "error";
    const status = msg === "forbidden" ? 403 : 502;
    return NextResponse.json({ error: msg }, { status });
  }
}
