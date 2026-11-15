import { NextResponse } from "next/server";

import { adminFetch, type AdminUser } from "@/lib/admin";

interface Params {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: Request, { params }: Params): Promise<Response> {
  const { id } = await params;
  let body: { role?: "user" | "admin" };
  try {
    body = (await req.json()) as { role?: "user" | "admin" };
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (body.role !== "user" && body.role !== "admin") {
    return NextResponse.json({ error: "invalid_role" }, { status: 400 });
  }
  try {
    const data = await adminFetch<AdminUser>(
      `/api/v1/admin/users/${id}/role`,
      { method: "PATCH", body: JSON.stringify({ role: body.role }) },
    );
    return NextResponse.json(data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "error";
    const status = msg === "forbidden" ? 403 : 502;
    return NextResponse.json({ error: msg }, { status });
  }
}
