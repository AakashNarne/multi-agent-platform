import { createTimeline, onScroll, svg, utils, type Scope } from "animejs";

import {
  AXIS_VARIANT,
  CALLOUT_KEYS,
  GUIDE_VARIANT,
  PART_IDS,
  PART_SELECTOR,
  POSE_ORDER,
  calloutPins,
  calloutTargets,
  calloutTransforms,
  partTargets,
  type CalloutKey,
  type Pose,
} from "@/components/machine";

import { DUR, EASE } from "@/lib/motion";

const isPose = (v: string | undefined): v is Pose => POSE_ORDER.some((p) => p === v);

const setAttr = (el: Element, name: string, value: string | undefined): void => {
  if (value === undefined) el.removeAttribute(name);
  else el.setAttribute(name, value);
};

/**
 * Phones: no pinning. Each chapter's own drawing starts in the previous pose and moves into
 * its own pose once, when it scrolls into view; leaders draw in.
 */
export function buildMobileChapters(root: HTMLElement, scope: Scope): void {
  const sections = root.querySelectorAll<HTMLElement>("[data-chapter]");
  const restore: (() => void)[] = [];

  sections.forEach((section) => {
    const pose = section.dataset.chapter;
    if (!isPose(pose)) return;
    const i = POSE_ORDER.indexOf(pose);
    const from = POSE_ORDER[i - 1];
    const svgEl = section.querySelector<SVGSVGElement>('[data-slot="figure"] svg');
    if (!from || !svgEl) return;

    const a = partTargets(from);
    const b = partTargets(pose);
    const ca = calloutTargets(from);
    const cb = calloutTargets(pose);
    const pa = calloutPins(from);
    const pb = calloutPins(pose);

    // Pins and leaders follow one proxy per callout, written as transforms on each render.
    const pins: Partial<Record<CalloutKey, { x: number; y: number }>> = {};
    const lines: Partial<Record<CalloutKey, { leader: SVGPathElement; pin: SVGGElement }>> = {};
    const render = (): void => {
      for (const k of CALLOUT_KEYS) {
        const el = lines[k];
        const p = pins[k];
        if (!el || !p) continue;
        const t = calloutTransforms(k, [p.x, p.y]);
        setAttr(el.leader, "transform", t.leader);
        setAttr(el.pin, "transform", t.pin);
      }
    };

    const tl = createTimeline({
      autoplay: false,
      defaults: { duration: DUR.long * 1.4, ease: EASE.inOut },
      onRender: render,
    });

    for (const id of PART_IDS) {
      const el = svgEl.querySelector<SVGElement>(PART_SELECTOR[id]);
      if (!el) continue;
      utils.set(el, { ...a[id] });
      tl.add(el, { ...b[id] }, 0);
    }

    // Axis and guides: crossfade the two poses' pre-drawn lines.
    const fade = (scopeSel: string, va: Pose, vb: Pose): void => {
      if (va === vb) return;
      const out = svgEl.querySelector<SVGElement>(`${scopeSel} [data-variant="${va}"]`);
      const into = svgEl.querySelector<SVGElement>(`${scopeSel} [data-variant="${vb}"]`);
      if (!out || !into) return;
      utils.set(out, { opacity: 1 });
      utils.set(into, { opacity: 0 });
      tl.add(out, { opacity: 0 }, 0);
      tl.add(into, { opacity: 1 }, 0);
    };
    fade("[data-axis]", AXIS_VARIANT[from], AXIS_VARIANT[pose]);
    fade(PART_SELECTOR.guides, GUIDE_VARIANT[from], GUIDE_VARIANT[pose]);

    for (const k of CALLOUT_KEYS) {
      const group = svgEl.querySelector<SVGGElement>(`[data-callout="${k}"]`);
      const leader = group?.querySelector<SVGPathElement>("[data-leader]");
      const rule = group?.querySelector<SVGPathElement>("[data-rule]");
      const pin = group?.querySelector<SVGGElement>("[data-pin]");
      if (!group || !leader || !rule || !pin) continue;
      lines[k] = { leader, pin };
      // The drawing is rendered at the target pose; start the pin where the previous pose had it.
      const proxy = { x: pa[k][0], y: pa[k][1] };
      pins[k] = proxy;
      tl.add(proxy, { x: pb[k][0], y: pb[k][1] }, 0);
      utils.set(group, { opacity: ca[k].opacity });
      tl.add(group, { opacity: cb[k].opacity }, 0);
      if (ca[k].opacity === 0 && cb[k].opacity === 1) {
        const [drawLeader] = svg.createDrawable(leader, 0, 0);
        const [drawRule] = svg.createDrawable(rule, 0, 0);
        if (drawLeader) tl.add(drawLeader, { draw: ["0 0", "0 1"], duration: DUR.long * 0.5, ease: EASE.out }, DUR.long * 0.4);
        if (drawRule) tl.add(drawRule, { draw: ["0 0", "0 1"], duration: DUR.long * 0.5, ease: EASE.out }, DUR.long * 0.8);
      }
      const end = calloutTransforms(k, pb[k]);
      restore.push(() => {
        for (const line of [leader, rule]) {
          line.removeAttribute("pathLength");
          line.removeAttribute("stroke-dasharray");
          line.removeAttribute("stroke-dashoffset");
          line.style.removeProperty("stroke-linecap");
        }
        setAttr(leader, "transform", end.leader);
        setAttr(pin, "transform", end.pin);
      });
    }
    render();

    let played = false;
    onScroll({
      target: svgEl,
      enter: "bottom-=20% top",
      onEnter: () => {
        if (played) return;
        played = true;
        tl.play();
      },
    });
  });

  scope.add(() => () => {
    for (const fn of restore) fn();
  });
}
