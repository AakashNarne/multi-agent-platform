"use client";

import * as React from "react";

import {
  applyAccentScales,
  clearAccentScales,
  generateAccentScales,
  isValidHex,
} from "@/lib/theme/accent-scale";
import {
  ACCENT_SCALE_STORAGE_KEY,
  ACCENT_STORAGE_KEY,
  DEFAULT_ACCENT_HEX,
  storageGet,
  storageRemove,
  storageSet,
} from "@/lib/theme/storage";

interface AccentContextValue {
  /** Current accent base hex (lowercase, #rrggbb). */
  accent: string;
  /** Apply + persist a new accent. Ignores invalid hex. */
  setAccent: (hex: string) => void;
  /** Back to the default blue; clears persisted accent. */
  resetAccent: () => void;
}

const AccentContext = React.createContext<AccentContextValue | null>(null);

export function useAccent(): AccentContextValue {
  const ctx = React.useContext(AccentContext);
  if (ctx === null) {
    throw new Error("useAccent must be used within AccentProvider");
  }
  return ctx;
}

export function AccentProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const [accent, setAccentState] = React.useState(DEFAULT_ACCENT_HEX);

  // Rehydrate from storage. The inline script in layout.tsx already applied
  // the persisted scale pre-paint; this syncs React state and covers the
  // (corrupt/missing scale) edge by regenerating from the stored hex.
  React.useEffect(() => {
    const stored = storageGet(ACCENT_STORAGE_KEY);
    if (
      stored !== null &&
      isValidHex(stored) &&
      stored !== DEFAULT_ACCENT_HEX
    ) {
      const scales = generateAccentScales(stored);
      if (scales !== null) {
        applyAccentScales(scales);
        setAccentState(stored.toLowerCase());
      }
    }
  }, []);

  const setAccent = React.useCallback((hex: string): void => {
    const normalized = hex.toLowerCase();
    if (!isValidHex(normalized)) return;
    const scales = generateAccentScales(normalized);
    if (scales === null) return;
    applyAccentScales(scales);
    setAccentState(normalized);
    storageSet(ACCENT_STORAGE_KEY, normalized);
    storageSet(ACCENT_SCALE_STORAGE_KEY, JSON.stringify(scales));
  }, []);

  const resetAccent = React.useCallback((): void => {
    clearAccentScales();
    setAccentState(DEFAULT_ACCENT_HEX);
    storageRemove(ACCENT_STORAGE_KEY);
    storageRemove(ACCENT_SCALE_STORAGE_KEY);
  }, []);

  const value = React.useMemo(
    () => ({ accent, setAccent, resetAccent }),
    [accent, setAccent, resetAccent],
  );

  return (
    <AccentContext.Provider value={value}>{children}</AccentContext.Provider>
  );
}
