"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";

interface Props {
  userId: string;
  email: string;
  currentRole: "user" | "admin";
}

export function RoleToggle({
  userId,
  email,
  currentRole,
}: Props): React.ReactElement {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const targetRole: "user" | "admin" = currentRole === "admin" ? "user" : "admin";

  async function flip(): Promise<void> {
    setErr(null);
    if (!window.confirm(
      `Change role for ${email} from "${currentRole}" to "${targetRole}"?`,
    )) {
      return;
    }
    const res = await fetch(`/api/admin/users/${userId}/role`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: targetRole }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setErr(typeof body.error === "string" ? body.error : `failed (${res.status})`);
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => void flip()}
      >
        Make {targetRole}
      </Button>
      {err && <p className="text-xs text-destructive">{err}</p>}
    </div>
  );
}
