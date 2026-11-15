import { NextResponse } from "next/server";

import { adminFetch, type AdminOrder } from "@/lib/admin";

interface Params {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, { params }: Params): Promise<Response> {
  const { id } = await params;
  let body: { reason?: string; stripe_refund?: boolean } = {};
  try {
    body = (await req.json()) as { reason?: string; stripe_refund?: boolean };
  } catch {
    body = {};
  }
  try {
    const data = await adminFetch<AdminOrder>(
      `/api/v1/admin/orders/${id}/refund`,
      {
        method: "POST",
        body: JSON.stringify({
          reason: body.reason ?? "",
          stripe_refund: body.stripe_refund ?? true,
        }),
      },
    );
    return NextResponse.json(data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "error";
    const status = msg === "forbidden" ? 403 : 502;
    return NextResponse.json({ error: msg }, { status });
  }
}
