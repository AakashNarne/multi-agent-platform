"use client";

import { useEffect, useState, type CSSProperties, type ReactElement, type ReactNode } from "react";

import { useAnimeScope } from "@/lib/motion";

import { buildDesktopStage } from "./engine-desktop";
import { buildMobileChapters } from "./engine-mobile";
import { Hud } from "./Hud";
import { TRACK_VARS } from "./stage-config";
import styles from "./ScrollStage.module.css";

type Mode = "static" | "desktop" | "mobile";

const DESKTOP = "(min-width: 768px) and (prefers-reduced-motion: no-preference)";
const MOBILE = "(max-width: 767.98px) and (prefers-reduced-motion: no-preference)";

export interface ScrollStageProps {
  /** The stage drawing (a server-rendered Machine in the assembled pose). */
  stage: ReactNode;
  /** The chapter sections, hero to run, in static layout. */
  children: ReactNode;
}

/**
 * Enhances the static landing chapters. Server markup is always `data-mode="static"`;
 * after mount the mode switches to `desktop` (sticky stage + HUD) or `mobile` (per-chapter
 * entrances). Reduced motion and JS off stay static. Scroll progress never enters React state.
 */
export function ScrollStage({ stage, children }: ScrollStageProps): ReactElement {
  const [mode, setMode] = useState<Mode>("static");

  useEffect(() => {
    const desktop = window.matchMedia(DESKTOP);
    const mobile = window.matchMedia(MOBILE);
    const update = (): void => setMode(desktop.matches ? "desktop" : mobile.matches ? "mobile" : "static");
    update();
    desktop.addEventListener("change", update);
    mobile.addEventListener("change", update);
    return () => {
      desktop.removeEventListener("change", update);
      mobile.removeEventListener("change", update);
    };
  }, []);

  const root = useAnimeScope<HTMLDivElement>(
    ({ reduced, scope }) => {
      const el = scope.root;
      if (reduced || !(el instanceof HTMLElement)) return;
      if (mode === "desktop") buildDesktopStage(el, scope);
      else if (mode === "mobile") buildMobileChapters(el, scope);
    },
    [mode],
  );

  return (
    <div ref={root} className={styles.landing} data-landing data-mode={mode} style={TRACK_VARS as CSSProperties}>
      <div className={styles.track} data-stage-track>
        <div className={styles.stage} data-stage aria-hidden="true">
          <div className={styles.bg} data-stage-bg data-ground="charcoal" />
          <div className={styles.figure}>{stage}</div>
        </div>
        {children}
      </div>
      {mode === "desktop" ? <Hud /> : null}
    </div>
  );
}
