"use client";

import * as React from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

export interface Swatch {
  name: string;
  hex: string;
}

interface SwatchGridProps {
  swatches: Swatch[];
  /** Currently selected base hex (lowercase). */
  selected: string;
  onSelect: (hex: string) => void;
}

/**
 * Preset accent swatches. Apple-like restraint: gentle scale on hover, press
 * compression, soft ring on the selected swatch — CSS transitions only.
 * (Magic MCP fallback: generated manually after the MCP returned no code.)
 */
export function SwatchGrid({
  swatches,
  selected,
  onSelect,
}: SwatchGridProps): React.ReactElement {
  return (
    <div className="grid grid-cols-5 gap-3 sm:grid-cols-9" role="group" aria-label="Accent color presets">
      {swatches.map((swatch) => {
        const isSelected = swatch.hex.toLowerCase() === selected.toLowerCase();
        return (
          <button
            key={swatch.hex}
            type="button"
            aria-label={`${swatch.name} accent`}
            aria-pressed={isSelected}
            onClick={() => onSelect(swatch.hex)}
            className={cn(
              "relative grid size-8 place-items-center rounded-full",
              "transition-transform duration-short ease-out",
              "hover:scale-[1.08] active:scale-95",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-elevated",
              isSelected &&
                "ring-2 ring-offset-2 ring-offset-elevated ring-[color:var(--swatch)]",
            )}
            style={
              {
                backgroundColor: swatch.hex,
                "--swatch": swatch.hex,
              } as React.CSSProperties
            }
          >
            <Check
              strokeWidth={3}
              className={cn(
                "size-3.5 text-white drop-shadow-sm transition-opacity duration-short",
                isSelected ? "opacity-100" : "opacity-0",
              )}
              aria-hidden
            />
          </button>
        );
      })}
    </div>
  );
}
