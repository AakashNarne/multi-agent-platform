import {
  createDraggable,
  createTimeline,
  createTimer,
  onScroll,
  stagger,
  svg,
  utils,
  type Scope,
} from "animejs";

import {
  CALLOUT_KEYS,
  PART_IDS,
  PART_SELECTOR,
  STAGE_VIEW,
  calloutPins,
  calloutTargets,
  partTargets,
  poseGeometry,
  type CalloutKey,
  type PartId,
  type Pose,
} from "@/components/machine";

import {
  HUD_INDEX,
  LAST_CHAPTER,
  MOVE_LEAD,
  MOVE_SPAN,
  SCROLL_VH,
  STAGE_CHAPTERS,
  activeChapterAt,
  hudValueAt,
  scrollAtHudValue,
  topOf,
} from "./stage-config";
import { SEL, measureStage, scrollStageTo, type StageMetrics } from "./stage-dom";

/** Timeline ms per vh of scroll. Only the ratio matters; the timeline is seeked, never played. */
const UNIT = 1000;
/** The rendered pose of the stage's server-side Machine. */
const BASE: Pose = "assembled";
/** The dial does a full day in this many ms while the machine runs. */
const DAY_MS = 24_000;
/** Colour variables swapped when the stage flips to charcoal (see machine.module.css). */
const GROUND_VARS = ["--ground", "--line-art", "--line", "--line-strong", "--line-detail", "--ink", "--ink-2", "--ink-3", "--ochre-text"] as const;
/** Page tokens the chapter copy and run tape read (see globals.css [data-ground]). */
const COPY_VARS = ["--ink", "--ink-2", "--ink-3", "--line", "--line-strong", "--ok-text", "--scheduled-text"] as const;
/** Chapters whose copy is on screen while the ground flips. */
const FLIP_CHAPTERS = ["schedule", "running"] as const;
/** Rendered callout text size, px. The SVG unit size is derived from the drawing's width. */
const CALLOUT_PX = 13;

type El = HTMLElement | SVGElement;

function req<T extends Element>(root: ParentNode, sel: string): T {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`stage: missing ${sel}`);
  return el;
}

/** Resolved values of `vars` on `el` as if it carried data-ground={ground}. */
function readGround(el: El, ground: "stone" | "charcoal", vars: readonly string[]): Record<string, string> {
  const prev = el.getAttribute("data-ground");
  el.setAttribute("data-ground", ground);
  const cs = getComputedStyle(el);
  const out: Record<string, string> = {};
  for (const v of vars) out[v] = cs.getPropertyValue(v).trim();
  if (prev === null) el.removeAttribute("data-ground");
  else el.setAttribute("data-ground", prev);
  return out;
}

const pairs = (from: Record<string, string>, to: Record<string, string>): Record<string, [string, string]> =>
  Object.fromEntries(Object.keys(from).map((k) => [k, [from[k] ?? "", to[k] ?? ""]]));

/**
 * Desktop scroll stage: one sticky Machine re-posed by a master timeline that is seeked
 * by scroll. Progress goes to the DOM only (part transforms, HUD playhead, data attributes).
 */
export function buildDesktopStage(root: HTMLElement, scope: Scope): void {
  const track = req<HTMLElement>(root, SEL.track);
  const svgEl = req<SVGSVGElement>(root, SEL.stageSvg);
  const bg = req<HTMLElement>(root, SEL.stageBg);
  const hud = req<HTMLElement>(root, SEL.hud);
  const bar = req<HTMLElement>(hud, SEL.hudBar);
  const head = req<HTMLElement>(hud, SEL.hudHead);
  const hudIndex = req<HTMLElement>(hud, SEL.hudIndex);
  const hudName = req<HTMLElement>(hud, SEL.hudName);

  const parts = {} as Record<PartId, El>;
  for (const id of PART_IDS) parts[id] = req<El>(svgEl, PART_SELECTOR[id]);
  const callout = {} as Record<CalloutKey, { group: El; leader: SVGPathElement; pin: El }>;
  for (const k of CALLOUT_KEYS) {
    const group = req<El>(svgEl, `[data-callout="${k}"]`);
    callout[k] = { group, leader: req<SVGPathElement>(group, "[data-leader]"), pin: req<El>(group, "[data-pin]") };
  }
  const axis = req<SVGPathElement>(svgEl, "[data-axis]");
  const guides = parts.guides;
  const tapeRows = Array.from(root.querySelectorAll<HTMLElement>('[data-chapter="running"] [data-slot="tape"] li'));
  const flipSections = FLIP_CHAPTERS.map((c) => req<HTMLElement>(track, `[data-chapter="${c}"]`));

  // 1. Hand the server-rendered pose to anime (its CSS transform overrides the SVG attribute).
  const base = partTargets(BASE);
  for (const id of PART_IDS) utils.set(parts[id], { ...base[id] });
  const basePins = calloutPins(BASE);
  const baseCallouts = calloutTargets(BASE);
  for (const k of CALLOUT_KEYS) {
    utils.set(callout[k].pin, { x: 0, y: 0 });
    utils.set(callout[k].group, { ...baseCallouts[k] });
  }
  const leaders = svg.createDrawable(CALLOUT_KEYS.map((k) => callout[k].leader), 0, 0);
  if (tapeRows.length) utils.set(tapeRows, { opacity: 0, y: 8 });
  utils.set(bg, { opacity: 0 });

  const stone = readGround(svgEl, "stone", GROUND_VARS);
  const charcoal = readGround(svgEl, "charcoal", GROUND_VARS);
  // The run section is marked charcoal for the static layout; on the stage its copy starts on
  // stone and flips with the background, like the schedule copy still leaving above it.
  const copyStone = flipSections.map((el) => readGround(el, "stone", COPY_VARS));
  const copyCharcoal = flipSections.map((el) => readGround(el, "charcoal", COPY_VARS));
  flipSections.forEach((el, i) => utils.set(el, { ...copyStone[i] }));

  // 2. Master timeline: one segment per chapter, all from-to so scrubbing backwards is exact.
  const at = (k: number): number => (topOf(k) - MOVE_LEAD) * UNIT;
  const span = MOVE_SPAN * UNIT;
  const ease = "inOut(3)";

  // Scroll state lives in closures, never React.
  let metrics: StageMetrics = measureStage(track);
  let dragging = false;
  let active = -1;
  let live = false;
  let visible = false;
  let inView = false;
  // Cached so the per-frame HUD write never reads layout.
  let railPx = 0;
  const measureRail = (): void => {
    railPx = bar.clientWidth - head.offsetWidth;
  };
  measureRail();
  const rail = (): number => railPx;

  const hand = parts.hand;
  const handRun = partTargets("running").hand.rotate;
  const dial = createTimer({
    duration: DAY_MS,
    loop: true,
    autoplay: false,
    // A direct write rather than utils.set (no animation object per frame). The hand only ever
    // carries a rotate, and the timeline rewrites its transform whenever it scrubs back through.
    onUpdate: (t) => {
      hand.style.transform = `rotate(${(handRun + t.iterationProgress * 360).toFixed(2)}deg)`;
    },
  });

  // HUD playhead: draggable along the tick rail, snapping to chapters.
  let pending: number | null = null;
  let raf = 0;
  const flush = (): void => {
    raf = 0;
    if (pending === null) return;
    const v = (pending / Math.max(rail(), 1)) * LAST_CHAPTER;
    pending = null;
    setActive(Math.round(v));
    scrollStageTo(track, scrollAtHudValue(v), false);
  };
  const draggable = createDraggable(head, {
    container: bar,
    x: { snap: () => STAGE_CHAPTERS.map((_, k) => (k / LAST_CHAPTER) * rail()) },
    y: false,
    cursor: { onHover: "grab", onGrab: "grabbing" },
    onGrab: () => {
      dragging = true;
    },
    onUpdate: (d) => {
      if (!dragging) return;
      pending = d.x;
      if (!raf) raf = requestAnimationFrame(flush);
    },
    onRelease: (d) => {
      if (!d.dragged) dragging = false;
    },
    // Land exactly on the snapped chapter, whatever the last drag frame scrolled to.
    onSettle: (d) => {
      if (!dragging) return;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      pending = null;
      const k = Math.round((d.x / Math.max(rail(), 1)) * LAST_CHAPTER);
      scrollStageTo(track, topOf(k), false);
      dragging = false;
      sync();
    },
  });

  const writeHud = (v: number): void => {
    const x = (v / LAST_CHAPTER) * rail();
    draggable.setX(x, true);
  };

  const setActive = (k: number): void => {
    if (k === active) return;
    active = k;
    const c = STAGE_CHAPTERS[k];
    if (!c) return;
    root.dataset.active = c.pose;
    head.setAttribute("aria-valuenow", String(k));
    head.setAttribute("aria-valuetext", c.label);
    hudIndex.textContent = HUD_INDEX(k);
    hudName.textContent = c.label;
  };

  const setLive = (on: boolean): void => {
    if (on === live) return;
    live = on;
    if (on) {
      svgEl.setAttribute("data-live", "");
      dial.play();
    } else {
      svgEl.removeAttribute("data-live");
      dial.pause();
    }
  };

  /** The HUD stays out of the hero; it arrives as the machine starts coming apart. It stays while
   *  it holds focus, so Home from the keyboard doesn't hide the slider under the user. */
  const hudFrom = topOf(1) - MOVE_LEAD;

  const setVisible = (on: boolean): void => {
    if (on === visible) return;
    visible = on;
    hud.dataset.visible = String(on);
  };

  const setInView = (on: boolean): void => {
    if (on === inView) return;
    inView = on;
    const wc = on ? "transform" : "";
    for (const id of PART_IDS) parts[id].style.willChange = wc;
  };

  /** Called on every scroll frame. Cheap: one scrollY read, a few attribute writes on change. */
  const sync = (): void => {
    const y = (window.scrollY - metrics.top) / metrics.vh;
    setVisible((y >= hudFrom || hud.contains(document.activeElement)) && y <= SCROLL_VH + 0.01);
    setInView(y > -1 && y < SCROLL_VH + 1);
    setLive(y >= topOf(LAST_CHAPTER) - MOVE_LEAD + MOVE_SPAN);
    if (dragging) return;
    setActive(activeChapterAt(y));
    writeHud(hudValueAt(y));
  };

  const fitCallouts = (): void => {
    const w = svgEl.getBoundingClientRect().width;
    if (w > 0) svgEl.style.setProperty("--machine-callout-size", `${((CALLOUT_PX * STAGE_VIEW.w) / w).toFixed(2)}px`);
  };

  // Exact sync, no smoothing: the HUD, data-active and the live flag read scrollY directly, so a
  // smoothed timeline trailed them by up to a chapter after a jump (the HUD said "run" while the
  // machine was still exploded on stone).
  const observer = onScroll({
    target: track,
    enter: "top top",
    leave: "bottom bottom",
    sync: true,
    onUpdate: sync,
    onResize: () => {
      metrics = measureStage(track);
      measureRail();
      fitCallouts();
      sync();
    },
  });

  const tl = createTimeline({ autoplay: observer, defaults: { ease, duration: span } });

  for (let k = 1; k <= LAST_CHAPTER; k++) {
    const fromPose = STAGE_CHAPTERS[k - 1]?.pose ?? BASE;
    const toPose = STAGE_CHAPTERS[k]?.pose ?? BASE;
    const t0 = at(k);
    const a = partTargets(fromPose);
    const b = partTargets(toPose);
    for (const id of PART_IDS) {
      const p = a[id];
      const q = b[id];
      if (p.x === q.x && p.y === q.y && p.rotate === q.rotate && p.opacity === q.opacity) continue;
      tl.add(parts[id], { x: [p.x, q.x], y: [p.y, q.y], rotate: [p.rotate, q.rotate], opacity: [p.opacity, q.opacity] }, t0);
    }

    const ga = poseGeometry(fromPose);
    const gb = poseGeometry(toPose);
    if (ga.axis !== gb.axis) tl.add(axis, { d: [ga.axis, gb.axis] }, t0);
    if (ga.guides !== gb.guides) tl.add(guides, { d: [ga.guides, gb.guides] }, t0);

    const ca = calloutTargets(fromPose);
    const cb = calloutTargets(toPose);
    const pa = calloutPins(fromPose);
    const pb = calloutPins(toPose);
    CALLOUT_KEYS.forEach((key, i) => {
      const c = callout[key];
      if (ga.leaders[key] !== gb.leaders[key]) {
        tl.add(c.leader, { d: [ga.leaders[key], gb.leaders[key]] }, t0);
        tl.add(
          c.pin,
          {
            x: [pa[key][0] - basePins[key][0], pb[key][0] - basePins[key][0]],
            y: [pa[key][1] - basePins[key][1], pb[key][1] - basePins[key][1]],
          },
          t0,
        );
      }
      if (ca[key].opacity !== cb[key].opacity) {
        tl.add(c.group, { opacity: [ca[key].opacity, cb[key].opacity] }, t0);
      }
      // A callout's leader draws in when its own chapter arrives.
      const drawable = leaders[i];
      if (drawable && ca[key].opacity === 0 && cb[key].opacity === 1) {
        tl.add(drawable, { draw: ["0 0", "0 1"], ease: "out(3)" }, t0 + span * 0.2);
      }
    });
  }

  // Ground flip across schedule → running: from the schedule pose settling to the run pose
  // settling. The background layer, the drawing's colours and both chapters' copy share one
  // segment, so text is never pale-on-stone or dark-on-charcoal.
  const flipAt = topOf(LAST_CHAPTER - 1) * UNIT;
  const flip = { duration: at(LAST_CHAPTER) + span - flipAt, ease: "inOut(2)" };
  tl.add(bg, { opacity: [0, 1], ...flip }, flipAt);
  tl.add(svgEl, { ...pairs(stone, charcoal), ...flip }, flipAt);
  flipSections.forEach((el, i) => {
    tl.add(el, { ...pairs(copyStone[i] ?? {}, copyCharcoal[i] ?? {}), ...flip }, flipAt);
  });

  // The run tape reads out line by line once the machine is back together.
  if (tapeRows.length) {
    tl.add(
      tapeRows,
      { opacity: [0, 1], y: [8, 0], duration: 0.1 * UNIT, ease: "out(3)", delay: stagger(0.07 * UNIT) },
      topOf(LAST_CHAPTER) * UNIT,
    );
  }

  // Pad to the exact scroll length so timeline progress equals scroll progress.
  const pad = { t: 0 };
  tl.add(pad, { t: 1, duration: 1, ease: "linear" }, SCROLL_VH * UNIT - 1);

  // 3. Re-measure when fonts land and whenever the wrapper or stage resizes.
  // The ResizeObserver's first callback and an already-settled fonts.ready both arrive before
  // anime binds the observer's target (it does that on its next frame, then refreshes itself),
  // and refresh() on a reverted observer would re-arm it. Skip the observer in both cases.
  let alive = true;
  const remeasure = (): void => {
    if (!alive || !track.isConnected) return;
    metrics = measureStage(track);
    measureRail();
    fitCallouts();
    if (observer.target === track && !observer.reverted) observer.refresh();
    draggable.refresh();
    sync();
  };
  const ro = new ResizeObserver(remeasure);
  ro.observe(track);
  ro.observe(svgEl);
  void document.fonts.ready.then(remeasure);

  fitCallouts();
  sync();

  // Non-anime cleanup runs with the scope's revert.
  scope.add(() => () => {
    alive = false;
    ro.disconnect();
    if (raf) cancelAnimationFrame(raf);
    for (const id of PART_IDS) parts[id].style.willChange = "";
    for (const k of CALLOUT_KEYS) {
      const leader = callout[k].leader;
      leader.removeAttribute("pathLength");
      leader.removeAttribute("stroke-dasharray");
      leader.removeAttribute("stroke-dashoffset");
    }
    svgEl.style.removeProperty("--machine-callout-size");
    // Back to each section's own data-ground tokens (static layout: run copy on charcoal).
    for (const el of flipSections) for (const v of COPY_VARS) el.style.removeProperty(v);
    for (const v of GROUND_VARS) svgEl.style.removeProperty(v);
    svgEl.removeAttribute("data-live");
    delete root.dataset.active;
  });
}
