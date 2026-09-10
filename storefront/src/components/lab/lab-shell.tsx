"use client";

/**
 * The lab's control bar and the element the scoped tokens hang off.
 *
 * A client component that takes server-rendered children, so the three
 * treatments below it stay in the server tree — the same boundary discipline
 * the real storefront has to keep.
 */

import { useState, type CSSProperties, type ReactNode } from "react";

import { cn } from "@/lib/utils";

const TYPES = [
  { id: "tight", label: "Inter Tight", note: "display + Inter body + JetBrains Mono" },
  { id: "serif", label: "Instrument Serif", note: "display + Inter body + JetBrains Mono" },
  { id: "geist", label: "Geist", note: "sans + mono, already on disk, reads as Vercel" },
] as const;

const RADII = ["0px", "2px", "6px", "12px"] as const;

const GROUNDS = [
  { id: "bone", label: "Bone", note: "#efeae6 — off-white, the lightest step worth shipping" },
  { id: "clay", label: "Clay", note: "#e1dbd5 — tinted; panels and rules start to separate" },
  { id: "stone", label: "Stone", note: "#d3ccc5 — warm mid-light, clearly a coloured page" },
  { id: "ash", label: "Ash", note: "#c3bdb6 — darkest that still holds AA on every accent" },
] as const;

type TypeId = (typeof TYPES)[number]["id"];
type GroundId = (typeof GROUNDS)[number]["id"];

export function LabShell({
  children,
  fontVariables,
}: {
  children: ReactNode;
  fontVariables: string;
}): React.ReactElement {
  const [type, setType] = useState<TypeId>("tight");
  const [radius, setRadius] = useState<string>(RADII[0]);
  const [ground, setGround] = useState<GroundId>("clay");

  return (
    <div
      className={cn("lab", fontVariables)}
      data-type={type}
      data-ground={ground}
      style={{ "--lab-radius": radius } as CSSProperties}
    >
      <div className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur">
        <div className="container flex flex-wrap items-center gap-x-8 gap-y-3 py-3 font-mono text-xs">
          <span className="uppercase tracking-wider text-muted">Direction lab</span>

          <div className="flex items-center gap-2">
            <span className="text-muted">Type</span>
            {TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setType(t.id)}
                title={t.note}
                className={cn(
                  "border px-2 py-1 transition-colors",
                  type === t.id
                    ? "border-foreground bg-foreground text-background"
                    : "border-foreground/25 hover:border-foreground",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-muted">Ground</span>
            {GROUNDS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGround(g.id)}
                title={g.note}
                className={cn(
                  "border px-2 py-1 transition-colors",
                  ground === g.id
                    ? "border-foreground bg-foreground text-background"
                    : "border-foreground/25 hover:border-foreground",
                )}
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-muted">Radius</span>
            {RADII.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRadius(r)}
                className={cn(
                  "border px-2 py-1 transition-colors",
                  radius === r
                    ? "border-foreground bg-foreground text-background"
                    : "border-foreground/25 hover:border-foreground",
                )}
              >
                {r}
              </button>
            ))}
          </div>

          <span className="text-muted">
            Theme toggle is in the site nav. Ground is a light-mode dial — dark
            is one fixed ramp.
          </span>
        </div>
      </div>

      {children}
    </div>
  );
}
