import { prefersReducedMotion } from "@/lib/motion";

import { TOTAL_VH, topOf } from "./stage-config";

/** Hooks the engine and the HUD share. Markup sets them; nothing else should query by class. */
export const SEL = {
  root: "[data-landing]",
  track: "[data-stage-track]",
  stage: "[data-stage]",
  stageBg: "[data-stage-bg]",
  stageSvg: "[data-stage] svg",
  hud: "[data-hud]",
  hudBar: "[data-hud-bar]",
  hudHead: "[data-hud-playhead]",
  hudIndex: "[data-hud-index]",
  hudName: "[data-hud-name]",
} as const;

export interface StageMetrics {
  /** Document y of the wrapper top, px. */
  top: number;
  /** One track unit (100svh) in px. */
  vh: number;
}

export function measureStage(track: HTMLElement): StageMetrics {
  const rect = track.getBoundingClientRect();
  return { top: rect.top + window.scrollY, vh: track.offsetHeight / TOTAL_VH };
}

/** Scroll so the wrapper is at y vh. `smooth` is ignored under reduced motion. */
export function scrollStageTo(track: HTMLElement, y: number, smooth: boolean): void {
  const m = measureStage(track);
  window.scrollTo({
    top: Math.round(m.top + y * m.vh),
    behavior: smooth && !prefersReducedMotion() ? "smooth" : "instant",
  });
}

export function scrollToChapter(track: HTMLElement, k: number): void {
  scrollStageTo(track, topOf(k), true);
}
