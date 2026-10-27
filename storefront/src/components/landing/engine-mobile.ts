import { createTimeline, onScroll, svg, utils, type Scope } from "animejs";

import {
  CALLOUT_KEYS,
  PART_IDS,
  PART_SELECTOR,
  POSE_ORDER,
  calloutPins,
  calloutTargets,
  partTargets,
  poseGeometry,
  type Pose,
} from "@/components/machine";

import { DUR, EASE } from "@/lib/motion";

const isPose = (v: string | undefined): v is Pose => POSE_ORDER.some((p) => p === v);

/**
 * Phones: no pinning. Each chapter's own drawing starts in the previous pose and moves into
 * its own pose once, when it scrolls into view; leaders draw in.
 */
export function buildMobileChapters(root: HTMLElement, scope: Scope): void {
  const sections = root.querySelectorAll<HTMLElement>("[data-chapter]");
  const drawn: SVGPathElement[] = [];

  sections.forEach((section) => {
    const pose = section.dataset.chapter;
    if (!isPose(pose)) return;
    const i = POSE_ORDER.indexOf(pose);
    const from = POSE_ORDER[i - 1];
    const svgEl = section.querySelector<SVGSVGElement>('[data-slot="figure"] svg');
    if (!from || !svgEl) return;

    const a = partTargets(from);
    const b = partTargets(pose);
    const ga = poseGeometry(from);
    const gb = poseGeometry(pose);
    const ca = calloutTargets(from);
    const cb = calloutTargets(pose);
    const pa = calloutPins(from);
    const pb = calloutPins(pose);

    const tl = createTimeline({ autoplay: false, defaults: { duration: DUR.long * 1.4, ease: EASE.inOut } });

    for (const id of PART_IDS) {
      const el = svgEl.querySelector<SVGElement>(PART_SELECTOR[id]);
      if (!el) continue;
      utils.set(el, { ...a[id] });
      tl.add(el, { ...b[id] }, 0);
    }
    const axis = svgEl.querySelector<SVGPathElement>("[data-axis]");
    if (axis) {
      utils.set(axis, { d: ga.axis });
      tl.add(axis, { d: gb.axis }, 0);
    }
    const guides = svgEl.querySelector<SVGPathElement>('[data-part="guides"]');
    if (guides) {
      utils.set(guides, { d: ga.guides });
      tl.add(guides, { d: gb.guides }, 0);
    }
    for (const k of CALLOUT_KEYS) {
      const group = svgEl.querySelector<SVGGElement>(`[data-callout="${k}"]`);
      const leader = group?.querySelector<SVGPathElement>("[data-leader]");
      const pin = group?.querySelector<SVGGElement>("[data-pin]");
      if (!group || !leader || !pin) continue;
      // The pin is drawn at the target pose; start it where the previous pose had it.
      utils.set(pin, { x: pa[k][0] - pb[k][0], y: pa[k][1] - pb[k][1] });
      utils.set(group, { opacity: ca[k].opacity });
      utils.set(leader, { d: ga.leaders[k] });
      tl.add(pin, { x: 0, y: 0 }, 0);
      tl.add(group, { opacity: cb[k].opacity }, 0);
      tl.add(leader, { d: gb.leaders[k] }, 0);
      if (ca[k].opacity === 0 && cb[k].opacity === 1) {
        const [drawable] = svg.createDrawable(leader, 0, 0);
        drawn.push(leader);
        if (drawable) tl.add(drawable, { draw: ["0 0", "0 1"], ease: EASE.out }, DUR.long * 0.4);
      }
    }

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
    for (const leader of drawn) {
      leader.removeAttribute("pathLength");
      leader.removeAttribute("stroke-dasharray");
      leader.removeAttribute("stroke-dashoffset");
    }
  });
}
