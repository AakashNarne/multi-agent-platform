"use client";

import * as React from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isValidHex } from "@/lib/theme/accent-scale";

interface HexInputProps {
  /** Current accent hex — syncs the field when changed elsewhere. */
  value: string;
  /** Called only with a valid #rrggbb value. */
  onValidHex: (hex: string) => void;
}

export function HexInput({
  value,
  onValidHex,
}: HexInputProps): React.ReactElement {
  const [draft, setDraft] = React.useState(value);
  const [invalid, setInvalid] = React.useState(false);

  // External change (swatch / wheel / reset) wins over a stale draft.
  React.useEffect(() => {
    setDraft(value);
    setInvalid(false);
  }, [value]);

  const onChange = (raw: string): void => {
    const next = raw.startsWith("#") ? raw : `#${raw}`;
    setDraft(next);
    if (isValidHex(next)) {
      setInvalid(false);
      onValidHex(next.toLowerCase());
    } else {
      setInvalid(next.length >= 7);
    }
  };

  return (
    <div className="space-y-1">
      <Label htmlFor="accent-hex" className="text-xs text-muted">
        Hex
      </Label>
      <Input
        id="accent-hex"
        value={draft}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        maxLength={7}
        className="h-8 w-28 font-mono text-xs"
        aria-invalid={invalid}
        aria-describedby={invalid ? "accent-hex-error" : undefined}
      />
      {invalid ? (
        <p id="accent-hex-error" className="text-xs text-destructive">
          Use 6-digit hex, e.g. #0071e3
        </p>
      ) : null}
    </div>
  );
}
