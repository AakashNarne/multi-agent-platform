"use client";

import * as React from "react";
import { SlidersHorizontal } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useAccent } from "@/components/preferences/accent-provider";
import { CustomPicker } from "@/components/preferences/custom-picker";
import { HexInput } from "@/components/preferences/hex-input";
import { ModeSelector } from "@/components/preferences/mode-selector";
import { MotionSelector } from "@/components/preferences/motion-selector";
import { SwatchGrid, type Swatch } from "@/components/preferences/swatch-grid";
import { DEFAULT_THEME } from "@/lib/theme/themes";
import { DEFAULT_ACCENT_HEX } from "@/lib/theme/storage";
import { DEFAULT_MOTION_LEVEL } from "@/lib/motion/level";
import { useMotionLevel } from "@/components/preferences/motion-provider";

/**
 * Preset accents. Cobalt is the product default and leads the row; the rest
 * span the hue circle at roughly even intervals so the row reads as a range
 * rather than a set of near-neighbours. Only the base hue and chroma are used —
 * the OKLCH generator derives both mode ladders, and holds lightness fixed per
 * step, so every preset lands on the same measured contrast as the default.
 */
const PRESETS: Swatch[] = [
  { name: "Cobalt", hex: DEFAULT_ACCENT_HEX },
  { name: "Indigo", hex: "#5b4bb0" },
  { name: "Plum", hex: "#8b3fa8" },
  { name: "Magenta", hex: "#b02a6e" },
  { name: "Crimson", hex: "#b4283a" },
  { name: "Rust", hex: "#a8471f" },
  { name: "Amber", hex: "#9a6205" },
  { name: "Moss", hex: "#4a7a1f" },
  { name: "Forest", hex: "#1c7345" },
  { name: "Teal", hex: "#0f7480" },
  { name: "Slate", hex: "#3d6b8a" },
];

/**
 * The trigger is a plain button whose classes the caller supplies, because it
 * now lives inside the 24px command bar and has to match the two controls
 * beside it exactly. The panel itself is unchanged.
 */
export function PreferencesDrawer({
  className,
}: {
  className?: string;
} = {}): React.ReactElement {
  const { accent, setAccent, resetAccent } = useAccent();
  const { setTheme } = useTheme();
  const { setLevel } = useMotionLevel();

  const reset = (): void => {
    resetAccent();
    setTheme(DEFAULT_THEME);
    setLevel(DEFAULT_MOTION_LEVEL);
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <button type="button" className={className} aria-label="Open preferences">
          <SlidersHorizontal className="size-3" strokeWidth={1.75} />
          <span className="text-secondary">prefs</span>
        </button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="flex w-96 flex-col gap-5 border-faint"
      >
        <SheetHeader>
          <SheetTitle>Preferences</SheetTitle>
        </SheetHeader>

        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Theme
          </h3>
          <ModeSelector />
        </section>

        <Separator />

        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Motion
          </h3>
          <MotionSelector />
        </section>

        <Separator />

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Accent color
          </h3>
          <SwatchGrid
            swatches={PRESETS}
            selected={accent}
            onSelect={setAccent}
          />
          <div className="flex items-end gap-4">
            <HexInput value={accent} onValidHex={setAccent} />
            <span
              className="mb-1 size-6 shrink-0 border border-faint"
              style={{ backgroundColor: accent }}
              aria-hidden
            />
          </div>
          <CustomPicker value={accent} onChange={setAccent} />
        </section>

        <div className="mt-auto">
          <Separator className="mb-4" />
          <Button type="button" variant="outline" size="sm" onClick={reset}>
            Reset to defaults
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
