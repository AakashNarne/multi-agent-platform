import { createDraggable, createTimeline, onScroll, stagger, svg, utils, type Scope } from "animejs";

import {
  AXIS_VARIANT,
  AXIS_VARIANTS,
  CALLOUT_KEYS,
  GUIDE_VARIANT,
  GUIDE_VARIANTS,
  PART_IDS,
  PART_SELECTOR,
  STAGE_VIEW,
  calloutPins,
  calloutTargets,
  calloutTransforms,
  partTargets,
  type CalloutKey,
  type PartId,
  type PartTarget,
  type Pose,
} from "@/components/machine";

import {
  HUD_INDEX,
  LAST_CHAPTER,
  RUN_SPAN,
  SCROLL_VH,
  STAGE_CHAPTERS,
  activeChapterAt,
  hudValueAt,
  scrollAtHudValue,
  segmentOf,
  topOf,
} from "./stage-config";
import { SEL, measureStage, scrollStageTo, type StageMetrics } from "./stage-dom";

/** Timeline ms per vh of scroll. Only the ratio matters; the timeline is seeked, never played. */
const UNIT = 1000;
/** The rendered pose of the stage's server-side Machine. */
const BASE: Pose = "assembled";
/**
 * onScroll smoothing: each frame anime moves the timeline this share of lerp(.01, .2) of the way
 * to the scroll position (0.3 → ~7% per frame), so the machine glides after the wheel instead of
 * stepping with it. Everything the stage shows (HUD included) reads the smoothed timeline time.
 */
const SMOOTH = 0.3;
/** Segments sit back to back and span whole tracks, so the scroll is the easing; this only rounds the joins. */
const EASE = "inOut(1.2)";
/** Chapters whose copy is on screen while the ground flips. */
const FLIP_CHAPTERS = ["schedule", "running"] as const;
/** Rendered callout text size, px. The SVG unit size is derived from the drawing's width. */
const CALLOUT_PX = 13;
/** The HUD arrives once the hero has started to leave (vh). */
const HUD_FROM = 0.25;
const EPS = 1e-3;

type El = HTMLElement | SVGElement;

interface Callout {
  group: El;
  leader: SVGPathElement;
  rule: SVGPathElement;
  pin: El;
}

/** One copy of the drawing. The stage stacks a stone and a charcoal copy and crossfades them. */
interface Layer {
  svg: SVGSVGElement;
  parts: Record<PartId, El>;
  axis: ReadonlyMap<Pose, El>;
  guides: ReadonlyMap<Pose, El>;
  callouts: Record<CalloutKey, Callout>;
}

function req<T extends Element>(root: ParentNode, sel: string): T {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`stage: missing ${sel}`);
  return el;
}

function pick(map: ReadonlyMap<Pose, El>, v: Pose): El {
  const el = map.get(v);
  if (!el) throw new Error(`stage: missing variant ${v}`);
  return el;
}

function readLayer(svgEl: SVGSVGElement): Layer {
  const parts = {} as Record<PartId, El>;
  for (const id of PART_IDS) parts[id] = req<El>(svgEl, PART_SELECTOR[id]);
  const variants = (scope: string, list: readonly Pose[]): ReadonlyMap<Pose, El> =>
    new Map(list.map((v) => [v, req<El>(svgEl, `${scope} [data-variant="${v}"]`)]));
  const callouts = {} as Record<CalloutKey, Callout>;
  for (const k of CALLOUT_KEYS) {
    const group = req<El>(svgEl, `[data-callout="${k}"]`);
    callouts[k] = {
      group,
      leader: req<SVGPathElement>(group, "[data-leader]"),
      rule: req<SVGPathElement>(group, "[data-rule]"),
      pin: req<El>(group, "[data-pin]"),
    };
  }
  return {
    svg: svgEl,
    parts,
    axis: variants("[data-axis]", AXIS_VARIANTS),
    guides: variants(PART_SELECTOR.guides, GUIDE_VARIANTS),
    callouts,
  };
}

/** The charcoal copy: decorative (the stage is aria-hidden), stacked over the stone one. */
function cloneCharcoal(svgEl: SVGSVGElement): SVGSVGElement {
  const copy = svgEl.cloneNode(true);
  if (!(copy instanceof SVGSVGElement)) throw new Error("stage: clone failed");
  copy.querySelectorAll("title, desc").forEach((el) => el.remove());
  for (const a of ["role", "aria-labelledby", "aria-describedby"]) copy.removeAttribute(a);
  copy.setAttribute("aria-hidden", "true");
  copy.setAttribute("data-ground", "charcoal");
  copy.setAttribute("data-stage-clone", "");
  copy.style.visibility = "hidden";
  svgEl.after(copy);
  return copy;
}

/** From-to values for only the properties that change between two part targets. */
function changed(a: PartTarget, b: PartTarget): Record<string, [number, number]> | null {
  const out: Record<string, [number, number]> = {};
  let any = false;
  for (const key of ["x", "y", "rotate", "opacity"] as const) {
    if (a[key] !== b[key]) {
      out[key] = [a[key], b[key]];
      any = true;
    }
  }
  return any ? out : null;
}

const setAttr = (el: Element, name: string, value: string | undefined): void => {
  if (value === undefined) el.removeAttribute(name);
  else el.setAttribute(name, value);
};

/**
 * Desktop scroll stage: one sticky Machine re-posed by a master timeline that is seeked by
 * smoothed scroll. Only transforms and opacity change per frame; the ground flip is a crossfade
 * between a stone and a charcoal copy of the drawing over a background opacity fade.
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

  const charcoalSvg = cloneCharcoal(svgEl);
  const layers = [readLayer(svgEl), readLayer(charcoalSvg)];
  const all = (get: (l: Layer) => El): El[] => layers.map(get);

  const tapeRows = Array.from(root.querySelectorAll<HTMLElement>('[data-chapter="running"] [data-slot="tape"] li'));
  const flipSections = FLIP_CHAPTERS.map((c) => req<HTMLElement>(track, `[data-chapter="${c}"]`));
  const flipGround = flipSections.map((el) => el.getAttribute("data-ground"));

  // 1. Hand the server-rendered pose to anime (its CSS transform overrides the SVG attribute).
  const base = partTargets(BASE);
  for (const id of PART_IDS) utils.set(all((l) => l.parts[id]), { ...base[id] });
  for (const v of AXIS_VARIANTS) utils.set(all((l) => pick(l.axis, v)), { opacity: v === AXIS_VARIANT[BASE] ? 1 : 0 });
  for (const v of GUIDE_VARIANTS) utils.set(all((l) => pick(l.guides, v)), { opacity: v === GUIDE_VARIANT[BASE] ? 1 : 0 });
  const baseCallouts = calloutTargets(BASE);
  for (const k of CALLOUT_KEYS) utils.set(all((l) => l.callouts[k].group), { ...baseCallouts[k] });
  const drawLeader = {} as Record<CalloutKey, ReturnType<typeof svg.createDrawable>>;
  const drawRule = {} as Record<CalloutKey, ReturnType<typeof svg.createDrawable>>;
  for (const k of CALLOUT_KEYS) {
    drawLeader[k] = svg.createDrawable(layers.map((l) => l.callouts[k].leader), 0, 0);
    drawRule[k] = svg.createDrawable(layers.map((l) => l.callouts[k].rule), 0, 0);
  }
  if (tapeRows.length) utils.set(tapeRows, { opacity: 0, y: 8 });
  utils.set([bg, charcoalSvg], { opacity: 0 });
  // The run section is marked charcoal for the static layout; on the stage its copy starts on
  // stone and flips with the background, like the schedule copy still leaving above it.
  for (const el of flipSections) el.setAttribute("data-ground", "stone");

  // Pins ride on the parts. One proxy per callout is tweened with the parts' ease; the timeline's
  // render writes it to both layers as a pin translate and a leader matrix (no `d` morphs).
  const basePins = calloutPins(BASE);
  const pins = {} as Record<CalloutKey, { x: number; y: number }>;
  const lastPin = {} as Record<CalloutKey, { x: number; y: number }>;
  for (const k of CALLOUT_KEYS) {
    pins[k] = { x: basePins[k][0], y: basePins[k][1] };
    lastPin[k] = { ...pins[k] };
  }
  const renderCallouts = (): void => {
    for (const k of CALLOUT_KEYS) {
      const p = pins[k];
      const last = lastPin[k];
      if (p.x === last.x && p.y === last.y) continue;
      last.x = p.x;
      last.y = p.y;
      const t = calloutTransforms(k, [p.x, p.y]);
      for (const l of layers) {
        setAttr(l.callouts[k].leader, "transform", t.leader);
        setAttr(l.callouts[k].pin, "transform", t.pin);
      }
    }
  };

  // Scroll state lives in closures, never React.
  let metrics: StageMetrics = measureStage(track);
  let dragging = false;
  /** After a HUD drag, the playhead stays on the snapped tick until the smoothed stage arrives. */
  let hold: number | null = null;
  let active = -1;
  let live = false;
  let visible = false;
  let inView = false;
  let flipped = false;
  let showStone = true;
  let showCharcoal = false;
  // Cached so the per-frame HUD write never reads layout.
  let railPx = 0;
  const measureRail = (): void => {
    railPx = bar.clientWidth - head.offsetWidth;
  };
  measureRail();
  const rail = (): number => railPx;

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
      hold = topOf(k);
      setActive(k);
      scrollStageTo(track, topOf(k), false);
      dragging = false;
      sync();
    },
  });

  const writeHud = (v: number): void => {
    draggable.setX((v / LAST_CHAPTER) * rail(), true);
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
    for (const l of layers) {
      if (on) l.svg.setAttribute("data-live", "");
      else l.svg.removeAttribute("data-live");
    }
  };

  /** Stays while the HUD holds focus, so Home from the keyboard doesn't hide the slider under the user. */
  const setVisible = (on: boolean): void => {
    if (on === visible) return;
    visible = on;
    hud.dataset.visible = String(on);
  };

  /** will-change is set once when the stage comes into view and dropped when it leaves. */
  const setInView = (on: boolean): void => {
    if (on === inView) return;
    inView = on;
    for (const l of layers) for (const id of PART_IDS) l.parts[id].style.willChange = on ? "transform" : "";
    bg.style.willChange = on ? "opacity" : "";
    charcoalSvg.style.willChange = on ? "opacity" : "";
  };

  // Ground flip across schedule → running: the move into the run pose. The copy's tokens swap
  // once, at the midpoint of the background fade; nothing colour-related tweens per frame.
  const [flipFrom, flipTo] = segmentOf(LAST_CHAPTER);
  const flipMid = (flipFrom + flipTo) / 2;

  const setFlipped = (on: boolean): void => {
    if (on === flipped) return;
    flipped = on;
    for (const el of flipSections) el.setAttribute("data-ground", on ? "charcoal" : "stone");
  };

  /** Only paint a copy that can be seen: charcoal from the start of the flip, stone until its end. */
  const setLayers = (y: number): void => {
    const s = y < flipTo - EPS;
    const c = y > flipFrom + EPS;
    if (s !== showStone) {
      showStone = s;
      svgEl.style.visibility = s ? "" : "hidden";
    }
    if (c !== showCharcoal) {
      showCharcoal = c;
      charcoalSvg.style.visibility = c ? "" : "hidden";
    }
  };

  /** Called on every smoothed frame. Cheap: one scrollY read, a few attribute writes on change. */
  const sync = (): void => {
    const raw = (window.scrollY - metrics.top) / metrics.vh;
    const y = Math.min(Math.max(tl.currentTime / UNIT, 0), SCROLL_VH);
    setVisible((raw >= HUD_FROM || hud.contains(document.activeElement)) && raw <= SCROLL_VH + 0.01);
    setInView(raw > -1 && raw < SCROLL_VH + 1);
    setLive(y >= topOf(LAST_CHAPTER) - EPS);
    setFlipped(y >= flipMid);
    setLayers(y);
    if (dragging) return;
    if (hold !== null) {
      if (Math.abs(raw - hold) > 0.01) hold = null;
      else if (Math.abs(y - hold) > 0.002) return;
      else hold = null;
    }
    setActive(activeChapterAt(y));
    writeHud(hudValueAt(y));
  };

  const fitCallouts = (): void => {
    const w = svgEl.getBoundingClientRect().width;
    if (w <= 0) return;
    const unitsPerPx = STAGE_VIEW.w / w;
    for (const l of layers) {
      l.svg.style.setProperty("--machine-callout-size", `${(CALLOUT_PX * unitsPerPx).toFixed(2)}px`);
      l.svg.style.setProperty("--machine-px", unitsPerPx.toFixed(4));
    }
  };

  const observer = onScroll({
    target: track,
    enter: "top top",
    leave: "bottom bottom",
    sync: SMOOTH,
    onUpdate: sync,
    onResize: () => {
      metrics = measureStage(track);
      measureRail();
      fitCallouts();
      sync();
    },
  });

  const tl = createTimeline({ autoplay: observer, defaults: { ease: EASE }, onRender: renderCallouts });

  // 2. Master timeline: one segment per chapter, back to back, all from-to so scrubbing back is exact.
  for (let k = 1; k <= LAST_CHAPTER; k++) {
    const fromPose = STAGE_CHAPTERS[k - 1]?.pose ?? BASE;
    const toPose = STAGE_CHAPTERS[k]?.pose ?? BASE;
    const [s0, s1] = segmentOf(k);
    const t0 = s0 * UNIT;
    const span = (s1 - s0) * UNIT;

    const a = partTargets(fromPose);
    const b = partTargets(toPose);
    for (const id of PART_IDS) {
      const tween = changed(a[id], b[id]);
      if (tween) tl.add(all((l) => l.parts[id]), { ...tween, duration: span }, t0);
    }

    // Axis and guides: crossfade the two poses' pre-drawn lines.
    const fade = (get: (l: Layer) => ReadonlyMap<Pose, El>, va: Pose, vb: Pose): void => {
      if (va === vb) return;
      tl.add(all((l) => pick(get(l), va)), { opacity: [1, 0], duration: span }, t0);
      tl.add(all((l) => pick(get(l), vb)), { opacity: [0, 1], duration: span }, t0);
    };
    fade((l) => l.axis, AXIS_VARIANT[fromPose], AXIS_VARIANT[toPose]);
    fade((l) => l.guides, GUIDE_VARIANT[fromPose], GUIDE_VARIANT[toPose]);

    const ca = calloutTargets(fromPose);
    const cb = calloutTargets(toPose);
    const pa = calloutPins(fromPose);
    const pb = calloutPins(toPose);
    for (const key of CALLOUT_KEYS) {
      const [ax, ay] = pa[key];
      const [bx, by] = pb[key];
      if (ax !== bx || ay !== by) tl.add(pins[key], { x: [ax, bx], y: [ay, by], duration: span }, t0);
      const oa = ca[key].opacity;
      const ob = cb[key].opacity;
      if (oa === ob) continue;
      // A callout arriving in its own chapter fades in over the first half of the move, then its
      // leader draws from the pin to the label and the rule runs under it, done before the pose lands.
      const arriving = oa === 0 && ob === 1;
      tl.add(all((l) => l.callouts[key].group), { opacity: [oa, ob], duration: arriving ? span * 0.5 : span }, t0);
      if (arriving) {
        tl.add(drawLeader[key], { draw: ["0 0", "0 1"], duration: span * 0.35, ease: "linear" }, t0 + span * 0.3);
        tl.add(drawRule[key], { draw: ["0 0", "0 1"], duration: span * 0.3, ease: "linear" }, t0 + span * 0.65);
      }
    }
  }

  // Ground flip: the charcoal background and the charcoal copy of the drawing fade in together, so
  // the faces always match the ground behind them.
  tl.add([bg, charcoalSvg], { opacity: [0, 1], duration: (flipTo - flipFrom) * UNIT }, flipFrom * UNIT);

  // 3. The run: once the machine is back together, the rest of the scroll turns the dial through
  //    one day (back to 07:15) and reads the tape out line by line.
  const [run0, run1] = RUN_SPAN;
  const runSpan = run1 - run0;
  const handRun = partTargets("running").hand.rotate;
  tl.add(all((l) => l.parts.hand), { rotate: [handRun, handRun + 360], duration: runSpan * UNIT, ease: "linear" }, run0 * UNIT);
  if (tapeRows.length) {
    const row = 0.12 * runSpan;
    const gap = tapeRows.length > 1 ? (0.8 * runSpan - row) / (tapeRows.length - 1) : 0;
    tl.add(
      tapeRows,
      { opacity: [0, 1], y: [8, 0], duration: row * UNIT, ease: "out(2)", delay: stagger(gap * UNIT) },
      (run0 + 0.05 * runSpan) * UNIT,
    );
  }

  // Pad to the exact scroll length so timeline progress equals scroll progress.
  const pad = { t: 0 };
  tl.add(pad, { t: 1, duration: 1, ease: "linear" }, SCROLL_VH * UNIT - 1);

  // 4. Re-measure when fonts land and whenever the wrapper or stage resizes.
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
    charcoalSvg.remove();
    const stone = layers[0];
    if (stone) {
      for (const id of PART_IDS) stone.parts[id].style.willChange = "";
      for (const k of CALLOUT_KEYS) {
        const c = stone.callouts[k];
        for (const line of [c.leader, c.rule]) {
          line.removeAttribute("pathLength");
          line.removeAttribute("stroke-dasharray");
          line.removeAttribute("stroke-dashoffset");
          line.style.removeProperty("stroke-linecap");
        }
        // Back to the server-rendered (BASE) pin and leader.
        const t = calloutTransforms(k, basePins[k]);
        setAttr(c.leader, "transform", t.leader);
        setAttr(c.pin, "transform", t.pin);
      }
    }
    bg.style.willChange = "";
    svgEl.style.visibility = "";
    svgEl.style.removeProperty("--machine-callout-size");
    svgEl.style.removeProperty("--machine-px");
    // Back to each section's own data-ground (static layout: run copy on charcoal).
    flipSections.forEach((el, i) => setAttr(el, "data-ground", flipGround[i] ?? undefined));
    svgEl.removeAttribute("data-live");
    delete root.dataset.active;
  });
}
