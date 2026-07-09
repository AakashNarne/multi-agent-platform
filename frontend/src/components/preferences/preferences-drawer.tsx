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
import { SwatchGrid, type Swatch } from "@/components/preferences/swatch-grid";

/**
 * Preset accents (DESIGN.md §1.2). Blue is the brand Action Blue default;
 * the rest are Apple HIG system colors (light values — the OKLCH generator
 * derives both mode scales from one base).
 */
const PRESETS: Swatch[] = [
  { name: "Blue", hex: "#0071e3" },
  { name: "Teal", hex: "#30b0c7" },
  { name: "Mint", hex: "#00c7be" },
  { name: "Green", hex: "#34c759" },
  { name: "Yellow", hex: "#ffcc00" },
  { name: "Orange", hex: "#ff9500" },
  { name: "Red", hex: "#ff3b30" },
  { name: "Pink", hex: "#ff2d55" },
  { name: "Purple", hex: "#af52de" },
];

export function PreferencesDrawer(): React.ReactElement {
  const { accent, setAccent, resetAccent } = useAccent();
  const { setTheme } = useTheme();

  const reset = (): void => {
    resetAccent();
    // Reset to the dark-first default (THEME.md), not "system" — matches the
    // defaultTheme in layout.tsx so "Reset to defaults" is a true reset.
    setTheme("dark");
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="size-9"
          aria-label="Open preferences"
        >
          <SlidersHorizontal className="size-4" strokeWidth={1.75} />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-96 flex-col gap-5 border-faint">
        <SheetHeader>
          <SheetTitle>Preferences</SheetTitle>
        </SheetHeader>

        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Appearance
          </h3>
          <ModeSelector />
        </section>

        <Separator />

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Accent color
          </h3>
          <SwatchGrid swatches={PRESETS} selected={accent} onSelect={setAccent} />
          <div className="flex items-end gap-4">
            <HexInput value={accent} onValidHex={setAccent} />
            <span
              className="mb-1 size-6 shrink-0 rounded-full border border-faint"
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
