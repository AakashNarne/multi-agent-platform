import { NextResponse } from "next/server";

interface Body {
  email: string;
  return_url: string;
  refresh_url: string;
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
  const res = await fetch(`${apiUrl()}/api/v1/billing/connect/onboarding`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return NextResponse.json({ error: text || `${res.status}` }, { status: 502 });
  }
  return NextResponse.json(await res.json());
}
