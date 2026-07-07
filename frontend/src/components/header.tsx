"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { PreferencesDrawer } from "@/components/preferences/preferences-drawer";
import { useHealth } from "@/lib/api/hooks";

function titleFor(pathname: string): string {
  if (pathname === "/") return "Dashboard";
  const segment = (pathname.split("/")[1] ?? "").replace(/-/g, " ");
  return segment.charAt(0).toUpperCase() + segment.slice(1);
}

export function Header(): React.ReactElement {
  const pathname = usePathname();
  const health = useHealth();

  const state: "pending" | "ok" | "error" = health.isPending
    ? "pending"
    : health.isError
      ? "error"
      : "ok";

  const label =
    state === "pending"
      ? "connecting"
      : state === "error"
        ? "unreachable"
        : (health.data?.status ?? "ok");

  const dotColor =
    state === "ok"
      ? "bg-accent"
      : state === "error"
        ? "bg-destructive"
        : "bg-muted";

  return (
    <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-faint bg-canvas/70 px-6 backdrop-blur-xl">
      <div className="flex items-center gap-2.5">
        <span className="font-mono text-xs text-muted">~/</span>
        <h1 className="text-[15px] font-semibold tracking-tight">
          {titleFor(pathname)}
        </h1>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 rounded-full border border-faint bg-panel/60 py-1 pl-2.5 pr-3">
          <span className="relative grid size-2 place-items-center">
            {state === "ok" ? (
              <span className="absolute inline-flex size-2 rounded-full bg-accent animate-ping-soft" />
            ) : null}
            <span className={cn("relative size-2 rounded-full", dotColor)} />
          </span>
          <span className="font-mono text-[11px] text-muted">
            api·{label}
          </span>
        </div>
        <ThemeToggle />
        <PreferencesDrawer />
      </div>
    </header>
  );
}
