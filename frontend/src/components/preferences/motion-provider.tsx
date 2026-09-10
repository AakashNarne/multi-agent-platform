"use client";

/**
 * Owns the motion-level preference: restores it, applies it, persists it, and
 * mirrors it to the cross-app cookie.
 *
 * The attribute itself is already stamped pre-paint by the inline script in
 * layout.tsx — this provider re-applies it only so a change made at runtime
 * takes effect without a reload, and so React has the value to render the
 * control's selected state.
 *
 * Changing the level changes what `--motion-*` resolves to, so the memoised
 * token read and the anime.js engine defaults both have to be invalidated;
 * refreshMotionDefaults does both.
 */

import * as React from "react";

import { refreshMotionDefaults } from "@/lib/motion/engine";
import {
  DEFAULT_MOTION_LEVEL,
  MOTION_COOKIE_KEY,
  MOTION_COOKIE_MAX_AGE,
  MOTION_STORAGE_KEY,
  applyMotionLevel,
  isMotionLevel,
  type MotionLevel,
} from "@/lib/motion/level";
import { storageGet, storageSet } from "@/lib/theme/storage";

interface MotionContextValue {
  level: MotionLevel;
  setLevel: (level: MotionLevel) => void;
}

const MotionContext = React.createContext<MotionContextValue | null>(null);

export function MotionProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const [level, setLevelState] =
    React.useState<MotionLevel>(DEFAULT_MOTION_LEVEL);

  React.useEffect(() => {
    const stored = storageGet(MOTION_STORAGE_KEY);
    if (isMotionLevel(stored) && stored !== DEFAULT_MOTION_LEVEL) {
      setLevelState(stored);
    }
  }, []);

  const setLevel = React.useCallback((next: MotionLevel): void => {
    setLevelState(next);
    storageSet(MOTION_STORAGE_KEY, next);
    applyMotionLevel(next);
    refreshMotionDefaults();
    document.cookie = `${MOTION_COOKIE_KEY}=${encodeURIComponent(next)}; path=/; max-age=${MOTION_COOKIE_MAX_AGE}; SameSite=Lax`;
  }, []);

  const value = React.useMemo(() => ({ level, setLevel }), [level, setLevel]);

  return (
    <MotionContext.Provider value={value}>{children}</MotionContext.Provider>
  );
}

export function useMotionLevel(): MotionContextValue {
  const value = React.useContext(MotionContext);
  if (value === null) {
    throw new Error("useMotionLevel must be used inside <MotionProvider>.");
  }
  return value;
}
