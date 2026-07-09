"use client";

import * as React from "react";
import { HslColorPicker, type HslColor } from "react-colorful";
import { converter, formatHex, parse } from "culori";

import { Button } from "@/components/ui/button";

const toHsl = converter("hsl");

function hexToHsl(hex: string): HslColor {
  const parsed = parse(hex);
  const hsl = parsed === undefined ? undefined : toHsl(parsed);
  return {
    h: Math.round(hsl?.h ?? 210),
    s: Math.round((hsl?.s ?? 1) * 100),
    l: Math.round((hsl?.l ?? 0.45) * 100),
  };
}

function hslToHex(color: HslColor): string {
  return formatHex({
    mode: "hsl",
    h: color.h,
    s: color.s / 100,
    l: color.l / 100,
  });
}

interface CustomPickerProps {
  value: string;
  onChange: (hex: string) => void;
}

/** "Custom…" expander around the react-colorful HSL picker. */
export function CustomPicker({
  value,
  onChange,
}: CustomPickerProps): React.ReactElement {
  const [open, setOpen] = React.useState(false);

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? "Hide custom picker" : "Custom..."}
      </Button>
      {open ? (
        <div className="rounded-lg border border-faint bg-panel p-3 [&_.react-colorful]:h-40 [&_.react-colorful]:w-full">
          <HslColorPicker
            color={hexToHsl(value)}
            onChange={(next) => onChange(hslToHex(next))}
          />
        </div>
      ) : null}
    </div>
  );
}
