/**
 * Named motion sequences — the app's whole animation vocabulary in one file.
 *
 * WHY SEQUENCES RATHER THAN LONGER ANIMATIONS. The tiers top out at 380ms and
 * deliberately stay there: a slow move is not a rich one, it is a slow one, and
 * every millisecond above ~400 is paid again on every repeat visit. Presence
 * comes from ORCHESTRATION instead — several short tokenised animations
 * sequenced against each other, so a boot reads as a machine coming up rather
 * than as one element easing in.
 *
 * WIPES, NOT FADES. An instrument surface is either showing a reading or it is
 * not; it does not dissolve. Every arrival here is a clip-path wipe or a short
 * translate, both of which are composited and neither of which touches layout.
 *
 * Everything routes through `tier()` and `staggered()`, so motion level
 * "reduced" shortens all of it and "off" collapses all of it — including the
 * delays, which is the part a hand-written stagger always gets wrong.
 *
 * CALL THESE INSIDE `scope.add()` wherever a scope is available (see
 * use-anime-scope.ts). The two leaf helpers at the bottom — `markPulse` and
 * `tapeRowIn` — are the exceptions: they run on individual rows of a table or
 * a log where one scope per row would cost more than the animation, so they
 * return their Animation for the caller to cancel on unmount.
 */

import {
  animate,
  createTimeline,
  text,
  type JSAnimation,
  type Timeline,
} from "animejs";

import { DRAW_IN, drawables } from "@/lib/motion/draw";
import { springTier } from "@/lib/motion/springs";
import { staggered } from "@/lib/motion/stagger";
import { motionIsOff, tier, tierWith } from "@/lib/motion/tiers";

/** Clip-path from-states. `none` is the settled value every wipe ends on. */
export const WIPE = {
  fromLeft: "inset(0 100% 0 0)",
  fromRight: "inset(0 0 0 100%)",
  fromTop: "inset(0 0 100% 0)",
  fromBottom: "inset(100% 0 0 0)",
  none: "inset(0 0 0 0)",
} as const;

export type WipeFrom = "fromLeft" | "fromRight" | "fromTop" | "fromBottom";

type Targets = Parameters<typeof animate>[0];

/** A surface uncovering itself from one edge. */
export function wipeIn(targets: Targets, from: WipeFrom): JSAnimation {
  return animate(targets, {
    clipPath: [WIPE[from], WIPE.none],
    ...tier("standard"),
  });
}

/**
 * Table rows arriving in sequence. The horizontal offset is small on purpose:
 * at 6px it reads as the row settling into its column, at 20px it reads as a
 * card sliding in, which is the idiom this direction replaced.
 */
export function rowsIn(targets: Targets): JSAnimation {
  return animate(targets, {
    opacity: [0, 1],
    translateX: [-6, 0],
    delay: staggered(),
    ...tier("standard"),
  });
}

/**
 * Readout rows in a detail pane. Vertical rather than horizontal, because a
 * readout column is read top-to-bottom and the motion should agree with the
 * reading order.
 */
export function readoutsIn(targets: Targets): JSAnimation {
  return animate(targets, {
    opacity: [0, 1],
    translateY: [4, 0],
    delay: staggered(),
    ...tier("fast"),
  });
}

/**
 * The chrome coming up, once per session.
 *
 * `<main>` is deliberately absent: `page-transition.tsx` already wipes the work
 * area on every navigation including the first, and two animations fighting
 * over one element's clip-path is how a first paint ends up half-drawn.
 */
export function bootSequence(parts: {
  statusRail: Targets;
  railItems: Targets;
  commandBar: Targets;
}): Timeline {
  const { duration: fast } = tier("fast");
  const tl = createTimeline({ defaults: tier("standard") });

  tl.add(
    parts.statusRail,
    { clipPath: [WIPE.fromLeft, WIPE.none], ...tier("standard") },
    0,
  );
  tl.add(
    parts.railItems,
    {
      opacity: [0, 1],
      translateX: [-8, 0],
      delay: staggered(),
      ...tier("fast"),
    },
    fast,
  );
  tl.add(
    parts.commandBar,
    { clipPath: [WIPE.fromRight, WIPE.none], ...tier("standard") },
    fast,
  );

  return tl;
}

/**
 * The AI draft landing in the new-agent form.
 *
 * This is the one place in the app where the machine writes on the operator's
 * behalf, and until now it happened in a single frame: you pressed Draft and a
 * form that was blank was suddenly full, with no indication of what had been
 * touched. The sequence says it in the order a reader needs it — the draft
 * panel acknowledges, its note uncovers, the fields it filled arrive down the
 * form, and the tools it granted pulse last, because a granted tool is the one
 * decision the operator is most likely to want to overrule.
 *
 * The individual steps stay on the everyday tiers; it is their ORCHESTRATION
 * that makes this a signature moment. A 760ms fade per field would read as a
 * slow form, not a considered one.
 */
export function draftArrival(parts: {
  panel: Element | null;
  note: Element | null;
  fields: Targets;
  grants: Element[];
}): Timeline | null {
  if (motionIsOff()) return null;

  const { duration: fast } = tier("fast");
  const { duration: standard } = tier("standard");
  const tl = createTimeline({ defaults: tier("standard") });

  if (parts.panel !== null) {
    tl.add(parts.panel, { opacity: [0.45, 1], ...tier("fast") }, 0);
  }
  if (parts.note !== null) {
    tl.add(
      parts.note,
      { clipPath: [WIPE.fromLeft, WIPE.none], ...tier("morph") },
      fast,
    );
  }
  tl.add(
    parts.fields,
    {
      opacity: [0, 1],
      translateX: [-8, 0],
      delay: staggered(),
      ...springTier("settle"),
    },
    fast,
  );
  if (parts.grants.length > 0) {
    tl.add(
      parts.grants,
      {
        scale: [1, 1.5, 1],
        delay: staggered(),
        ...tierWith("standard", "out"),
      },
      fast + standard,
    );
  }

  return tl;
}

/**
 * A workflow graph arriving on the canvas.
 *
 * The edges are the point: a DAG that fades in whole is a picture, a DAG whose
 * connections draw themselves from source to target is the machine explaining
 * how it runs. That is worth the signature tier, and it is the only thing here
 * that gets it.
 *
 * The nodes only fade. React Flow positions every node with an inline
 * `transform: translate(...)`, so animating scale or translate here would
 * overwrite it and stack the whole graph at the canvas origin — the same trap
 * the dialog's centring hits, with a worse failure mode because it looks like
 * a data bug.
 */
export function graphArrival(root: ParentNode): Timeline | null {
  if (motionIsOff()) return null;

  const nodes = root.querySelectorAll(".react-flow__node");
  const paths = drawables(root, ".react-flow__edge-path");
  if (nodes.length === 0 && paths.length === 0) return null;

  const { duration: fast } = tier("fast");
  const tl = createTimeline({ defaults: tier("standard") });

  if (nodes.length > 0) {
    tl.add(nodes, { opacity: [0, 1], delay: staggered(), ...tier("morph") }, 0);
  }
  if (paths.length > 0) {
    tl.add(paths, { ...DRAW_IN, delay: staggered(), ...tier("signature") }, fast);
  }

  return tl;
}

/**
 * One ring pulse when a status mark changes state, then hold. Not a loop: a
 * table with thirty marks in it must not become a light show, and the point is
 * to catch the eye on the transition, not to keep it there.
 *
 * Scale is safe on this element — a 6px absolutely-sized square with no
 * children — so it composites without touching layout.
 */
export function markPulse(el: Element): JSAnimation | null {
  if (motionIsOff()) return null;
  return animate(el, {
    scale: [1, 2.4, 1],
    opacity: [1, 0.45, 1],
    ...tierWith("standard", "out"),
  });
}

/** A tape line arriving. Runs per row, so it is the cheapest thing here. */
export function tapeRowIn(el: Element): JSAnimation | null {
  if (motionIsOff()) return null;
  return animate(el, {
    opacity: [0, 1],
    translateX: [-4, 0],
    ...tier("fast"),
  });
}

/**
 * A route headline assembling itself from its characters.
 *
 * The one deliberately showy moment in the app, and it is confined to one
 * element per screen: the 32px display headline in `route-header.tsx`. It is
 * the thing that answers "where am I" on arrival, so it is the one thing worth
 * spending an orchestrated entrance on.
 *
 * `text.split()` mutates the DOM, so the caller must run this inside
 * `scope.add()` and revert the returned splitter on cleanup — under StrictMode
 * an un-reverted split nests a second generation of per-character spans inside
 * the first. Returns null when the tiers are collapsed, in which case nothing
 * was split and there is nothing to revert.
 */
export function headlineIn(
  el: HTMLElement,
): { revert: () => void } | null {
  if (motionIsOff()) return null;
  const split = text.split(el, { chars: true, words: false });
  animate(split.chars, {
    opacity: [0, 1],
    translateY: ["0.3em", "0em"],
    delay: staggered(),
    ...tier("morph"),
  });
  return split;
}
