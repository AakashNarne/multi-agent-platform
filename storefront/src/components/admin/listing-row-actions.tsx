"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";

interface Props {
  listingId: string;
  currentStatus: string;
}

export function ListingRowActions({
  listingId,
  currentStatus,
}: Props): React.ReactElement {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  async function act(action: "approve" | "reject"): Promise<void> {
    setErr(null);
    const note = action === "reject"
      ? window.prompt("Optional note for the rejection (sent to internal log only):") ?? ""
      : "";
    const res = await fetch(
      `/api/admin/listings/${listingId}/${action}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      },
    );
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setErr(typeof body.error === "string" ? body.error : `failed (${res.status})`);
      return;
    }
    startTransition(() => router.refresh());
  }

  const disabled = pending;

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={disabled || currentStatus === "approved"}
          onClick={() => void act("approve")}
        >
          Approve
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={disabled || currentStatus === "rejected"}
          onClick={() => void act("reject")}
        >
          Reject
        </Button>
      </div>
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}
