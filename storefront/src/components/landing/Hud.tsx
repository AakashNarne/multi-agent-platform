"use client";

import type { KeyboardEvent, MouseEvent, ReactElement } from "react";

import { HUD_INDEX, LAST_CHAPTER, STAGE_CHAPTERS } from "./stage-config";
import { SEL, scrollToChapter } from "./stage-dom";
import styles from "./Hud.module.css";

const KEY_STEP: Readonly<Record<string, (k: number) => number>> = {
  ArrowRight: (k) => k + 1,
  ArrowUp: (k) => k + 1,
  PageDown: (k) => k + 1,
  ArrowLeft: (k) => k - 1,
  ArrowDown: (k) => k - 1,
  PageUp: (k) => k - 1,
  Home: () => 0,
  End: () => LAST_CHAPTER,
};

function trackOf(el: Element): HTMLElement | null {
  return el.closest(SEL.root)?.querySelector<HTMLElement>(SEL.track) ?? null;
}

/**
 * Chapter scrubber for the desktop stage. It never holds scroll progress in React state:
 * the stage engine writes the playhead transform, aria-valuenow/-valuetext and the label
 * straight to the DOM, and drives the playhead drag with createDraggable.
 */
export function Hud(): ReactElement {
  const first = STAGE_CHAPTERS[0];

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const step = KEY_STEP[e.key];
    if (!step) return;
    e.preventDefault();
    const track = trackOf(e.currentTarget);
    if (!track) return;
    const now = Number(e.currentTarget.getAttribute("aria-valuenow") ?? 0);
    const next = Math.min(Math.max(step(now), 0), LAST_CHAPTER);
    scrollToChapter(track, next);
  };

  const onLink = (e: MouseEvent<HTMLAnchorElement>, k: number): void => {
    const track = trackOf(e.currentTarget);
    if (!track) return;
    e.preventDefault();
    scrollToChapter(track, k);
  };

  return (
    <div className={styles.hud} data-hud data-ground="charcoal" data-visible="false">
      <p className={styles.label} aria-hidden="true">
        <span data-hud-index>{HUD_INDEX(0)}</span> / {HUD_INDEX(LAST_CHAPTER)} ·{" "}
        <span data-hud-name className={styles.name}>
          {first?.label}
        </span>
      </p>
      <div className={styles.bar} data-hud-bar>
        {STAGE_CHAPTERS.map((c, k) => (
          <span key={c.pose} className={styles.tick} style={{ left: `calc(var(--rail) * ${k / LAST_CHAPTER} + var(--head) / 2)` }} />
        ))}
        <div
          role="slider"
          tabIndex={0}
          aria-label="Landing chapters"
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={LAST_CHAPTER}
          aria-valuenow={0}
          aria-valuetext={first?.label}
          className={styles.head}
          data-hud-playhead
          onKeyDown={onKeyDown}
        />
      </div>
      <nav aria-label="Chapters">
        <ol className={styles.links}>
          {STAGE_CHAPTERS.map((c, k) => (
            <li key={c.pose}>
              <a href={`#${c.pose === "running" ? "run" : c.pose}`} className={styles.link} onClick={(e) => onLink(e, k)}>
                <span aria-hidden="true">{HUD_INDEX(k)}</span>
                <span className={styles.srOnly}>{`Chapter ${HUD_INDEX(k)}: ${c.label}`}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
