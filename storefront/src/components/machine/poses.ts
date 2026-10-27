// One pose table drives both the static server render (SVG transform attributes)
// and the anime.js timelines (partTargets / calloutTargets / calloutTransforms).

import { along, add, f, P, S, hourDeg, polar, type Pt } from "./geometry";

export type Pose = "assembled" | "role" | "tools" | "memory" | "model" | "schedule" | "running";

export const POSE_ORDER: readonly Pose[] = ["assembled", "role", "tools", "memory", "model", "schedule", "running"];

export type ToolId = "web" | "python" | "sql" | "files";

/** Bottom to top in the stack. */
export const TOOL_ORDER: readonly ToolId[] = ["files", "sql", "python", "web"];

export type PartId =
  | "housing"
  | "hand"
  | "io"
  | "role"
  | "model"
  | "core-light"
  | "memory"
  | "drum"
  | "tools"
  | "tool:files"
  | "tool:sql"
  | "tool:python"
  | "tool:web"
  | "schedule"
  | "gear"
  | "guides";

export const PART_IDS: readonly PartId[] = [
  "housing",
  "hand",
  "io",
  "role",
  "model",
  "core-light",
  "memory",
  "drum",
  "tools",
  "tool:files",
  "tool:sql",
  "tool:python",
  "tool:web",
  "schedule",
  "gear",
  "guides",
];

/** CSS selector for each target, relative to the machine's <svg>. */
export const PART_SELECTOR: Readonly<Record<PartId, string>> = {
  housing: '[data-part="housing"]',
  hand: '[data-part="hand"]',
  io: '[data-part="io"]',
  role: '[data-part="role"]',
  model: '[data-part="model"]',
  "core-light": '[data-part="core-light"]',
  memory: '[data-part="memory"]',
  drum: '[data-part="drum"]',
  tools: '[data-part="tools"]',
  "tool:files": '[data-part="tool"][data-tool="files"]',
  "tool:sql": '[data-part="tool"][data-tool="sql"]',
  "tool:python": '[data-part="tool"][data-tool="python"]',
  "tool:web": '[data-part="tool"][data-tool="web"]',
  schedule: '[data-part="schedule"]',
  gear: '[data-part="gear"]',
  guides: '[data-part="guides"]',
};

export type CalloutKey = "role" | "tools" | "memory" | "model" | "schedule";

export const CALLOUT_KEYS: readonly CalloutKey[] = ["role", "tools", "memory", "model", "schedule"];

export type CalloutState = "on" | "dim" | "off";

export const CALLOUT_OPACITY: Readonly<Record<CalloutState, number>> = { on: 1, dim: 0.38, off: 0 };

/**
 * One part in one pose, in world units.
 * lift: along the explode axis (world z, up). slide: along world x (out of the right face).
 * rotate: degrees, clockwise, in the part's own face plane (gear and drum: top plane; hand: dial face).
 */
export interface PartState {
  lift: number;
  slide: number;
  rotate: number;
  opacity: number;
}

export interface PoseDef {
  parts: Record<PartId, PartState>;
  callouts: Record<CalloutKey, CalloutState>;
}

/** Stage hint only: the component takes `ground` as a prop; the stage crossfades grounds itself. */
export const POSE_GROUND: Readonly<Record<Pose, "stone" | "charcoal">> = {
  assembled: "stone",
  role: "stone",
  tools: "stone",
  memory: "stone",
  model: "stone",
  schedule: "charcoal",
  running: "charcoal",
};

// ---- Assembled geometry (world units). Every part is drawn here; poses only translate/rotate groups.

export const HOUSING = { x: 140, y: 105, h: 150 } as const;
export const MODEL = { half: 58, z0: 150, h: 52 } as const;
export const DRUM = { r: 72, z0: 202, h: 50 } as const;
export const CART = { x: 110, y: 80, z0: 252, h: 18 } as const;
export const GEAR = { z0: 324, h: 12, rTip: 96, rRoot: 90 } as const;
export const PLATE = { x0: 140, x1: 146, y0: 30, y1: 96, z0: 100, z1: 132 } as const;
export const DIAL = { cx: -40, cz: 80, r: 58 } as const;

/** Wheel angle (top plane) of the fixed index on the schedule arm: the gear's rightmost point on screen. */
export const INDEX_DEG = -45;
/** The tappet sits at 07:00 on the wheel. */
export const TAPPET_HOUR = 7;
/** Wheel rotation that brings the 07:00 tappet to the index. */
const GEAR_SET = INDEX_DEG - hourDeg(TAPPET_HOUR);
/** Wheel rotation before the schedule chapter: 00 at the index. */
const GEAR_IDLE = GEAR_SET - TAPPET_HOUR * 15;

const hand = (h: number, m: number): number => (h + m / 60) * 15;

const cartBase = (tool: ToolId): number => CART.z0 + CART.h * TOOL_ORDER.indexOf(tool);

// ---- Pose table

interface PoseSpec {
  model: number;
  memory: number;
  tools: number;
  /** Extra lift per cartridge step (files 0, sql 1, python 2, web 3). */
  spread: number;
  /** Slide of the top cartridge; lower ones slide proportionally less. */
  slide: number;
  schedule: number;
  role: number;
  drum: number;
  gear: number;
  hand: number;
  light: number;
  guides: number;
  callouts: Record<CalloutKey, CalloutState>;
}

const OFF: Record<CalloutKey, CalloutState> = { role: "off", tools: "off", memory: "off", model: "off", schedule: "off" };

const SPECS: Record<Pose, PoseSpec> = {
  assembled: {
    model: 0, memory: 0, tools: 0, spread: 0, slide: 0, schedule: 0, role: 0,
    drum: 0, gear: GEAR_IDLE, hand: hand(6, 40), light: 0, guides: 0,
    callouts: OFF,
  },
  role: {
    model: 36, memory: 72, tools: 108, spread: 6, slide: 0, schedule: 150, role: 36,
    drum: 0, gear: GEAR_IDLE, hand: hand(6, 40), light: 0, guides: 1,
    callouts: { ...OFF, role: "on" },
  },
  tools: {
    model: 48, memory: 96, tools: 156, spread: 14, slide: 64, schedule: 228, role: 20,
    drum: 0, gear: GEAR_IDLE, hand: hand(6, 40), light: 0, guides: 1,
    callouts: { ...OFF, role: "dim", tools: "on" },
  },
  memory: {
    model: 48, memory: 112, tools: 216, spread: 8, slide: 24, schedule: 272, role: 20,
    drum: 90, gear: GEAR_IDLE, hand: hand(6, 40), light: 0, guides: 1,
    callouts: { ...OFF, role: "dim", tools: "dim", memory: "on" },
  },
  model: {
    model: 72, memory: 124, tools: 176, spread: 10, slide: 24, schedule: 236, role: 20,
    drum: 90, gear: GEAR_IDLE, hand: hand(6, 40), light: 1, guides: 1,
    callouts: { ...OFF, role: "dim", tools: "dim", memory: "dim", model: "on" },
  },
  schedule: {
    model: 48, memory: 96, tools: 148, spread: 10, slide: 24, schedule: 248, role: 20,
    drum: 90, gear: GEAR_SET, hand: hand(6, 40), light: 1, guides: 1,
    callouts: { role: "dim", tools: "dim", memory: "dim", model: "dim", schedule: "on" },
  },
  running: {
    model: 0, memory: 0, tools: 0, spread: 0, slide: 0, schedule: 0, role: 0,
    drum: 90, gear: GEAR_SET, hand: hand(7, 15), light: 1, guides: 0,
    callouts: OFF,
  },
};

const st = (lift: number, slide = 0, rotate = 0, opacity = 1): PartState => ({ lift, slide, rotate, opacity });

function build(s: PoseSpec): PoseDef {
  const tool = (id: ToolId): PartState => {
    const i = TOOL_ORDER.indexOf(id);
    return st(s.spread * i, (s.slide * (i + 1)) / TOOL_ORDER.length);
  };
  return {
    parts: {
      housing: st(0),
      hand: st(0, 0, s.hand),
      io: st(0),
      role: st(0, s.role),
      model: st(s.model),
      "core-light": st(0, 0, 0, s.light),
      memory: st(s.memory),
      drum: st(0, 0, s.drum),
      tools: st(s.tools),
      "tool:files": tool("files"),
      "tool:sql": tool("sql"),
      "tool:python": tool("python"),
      "tool:web": tool("web"),
      schedule: st(s.schedule),
      gear: st(0, 0, s.gear),
      guides: st(0, 0, 0, s.guides),
    },
    callouts: s.callouts,
  };
}

export const POSES: Readonly<Record<Pose, PoseDef>> = {
  assembled: build(SPECS.assembled),
  role: build(SPECS.role),
  tools: build(SPECS.tools),
  memory: build(SPECS.memory),
  model: build(SPECS.model),
  schedule: build(SPECS.schedule),
  running: build(SPECS.running),
};

// ---- Targets in SVG units

export interface PartTarget {
  x: number;
  y: number;
  rotate: number;
  opacity: number;
}

const r1 = (v: number): number => Math.round(v * 100) / 100;

/** Screen offset (SVG units) of a lift + slide. */
export function offsetOf(state: Pick<PartState, "lift" | "slide">): Pt {
  return add(along.z(state.lift), along.x(state.slide));
}

/** anime.js-ready targets: `{ x, y }` in SVG units, `rotate` in degrees, `opacity` 0–1. */
export function partTargets(pose: Pose): Record<PartId, PartTarget> {
  const parts = POSES[pose].parts;
  const out = {} as Record<PartId, PartTarget>;
  for (const id of PART_IDS) {
    const s = parts[id];
    const [x, y] = offsetOf(s);
    out[id] = { x: r1(x), y: r1(y), rotate: s.rotate, opacity: s.opacity };
  }
  return out;
}

export function calloutTargets(pose: Pose): Record<CalloutKey, { opacity: number }> {
  const c = POSES[pose].callouts;
  return {
    role: { opacity: CALLOUT_OPACITY[c.role] },
    tools: { opacity: CALLOUT_OPACITY[c.tools] },
    memory: { opacity: CALLOUT_OPACITY[c.memory] },
    model: { opacity: CALLOUT_OPACITY[c.model] },
    schedule: { opacity: CALLOUT_OPACITY[c.schedule] },
  };
}

// ---- Callout layout (fixed label columns; pins ride on the parts)

export interface CalloutLayout {
  /** Text start x. */
  x: number;
  /** Rule y; the title sits 22 above it, the benefit line 7 above it. */
  ruleY: number;
  side: "left" | "right";
}

/** Column width: the longest benefit line (27 mono characters) at 13 units, plus a little air. */
export const CALLOUT_WIDTH = 224;

/** Left-hand columns are set ragged-left (text-anchor end), so text always grows away from the machine. */
export const CALLOUT_LAYOUT: Readonly<Record<CalloutKey, CalloutLayout>> = {
  schedule: { x: 852, ruleY: 120, side: "right" },
  tools: { x: 852, ruleY: 272, side: "right" },
  model: { x: 852, ruleY: 432, side: "right" },
  role: { x: 852, ruleY: 738, side: "right" },
  memory: { x: 176, ruleY: 332, side: "left" },
};

/** `benefit` is pre-broken into lines (SVG text doesn't wrap); keep each line within 27 characters. */
export const CALLOUT_COPY: Readonly<Record<CalloutKey, { index: string; title: string; benefit: readonly string[] }>> = {
  role: { index: "01", title: "Role", benefit: ["the job, in plain words"] },
  tools: { index: "02", title: "Tools", benefit: ["reads web pages, runs code,", "opens your files"] },
  memory: { index: "03", title: "Memory", benefit: ["remembers what it", "learned last time"] },
  model: { index: "04", title: "Model", benefit: ["runs on your computer", "by default"] },
  schedule: { index: "05", title: "Schedule", benefit: ["wakes up at 07:00", "and gets on with it"] },
};

/** Point on the top plane of a part at world height z, given a wheel angle and radius. */
function topPoint(deg: number, r: number, z: number): Pt {
  const [u, v] = polar(deg, r);
  return P(u, v, z);
}

/** Pin anchor for each callout, in SVG units, with the pose applied. */
export function calloutPins(pose: Pose): Record<CalloutKey, Pt> {
  const p = POSES[pose].parts;
  const web = cartBase("web");
  const midDrum = DRUM.z0 + DRUM.h / 2;
  return {
    role: add(P(PLATE.x1, PLATE.y0 + 5, PLATE.z0 + 7), offsetOf(p.role)),
    tools: add(add(P(CART.x, 0, web + CART.h / 2), offsetOf(p.tools)), offsetOf(p["tool:web"])),
    memory: add(P(-DRUM.r * Math.SQRT1_2, DRUM.r * Math.SQRT1_2, midDrum), offsetOf(p.memory)),
    model: add(P(MODEL.half, -40, MODEL.z0 + MODEL.h / 2), offsetOf(p.model)),
    schedule: add(topPoint(INDEX_DEG, 116, GEAR.z0 + GEAR.h), offsetOf(p.schedule)),
  };
}

const seg = (a: Pt, b: Pt): string => `M${f(a)}L${f(b)}`;
const round1 = (p: Pt): Pt => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];

/*
 * Callout lines never change shape. Each callout is drawn once in its own chapter's pose (the
 * callout keys are pose names): a leader `M pin L elbow` and a fixed rule `M elbow H end` under
 * the label. Other poses move the pin with a translate and the leader with a matrix that keeps
 * the elbow fixed and lands the start on the new pin, so the stage animates transforms, not `d`.
 */

interface CalloutFrame {
  pin: Pt;
  elbow: Pt;
  far: number;
}

const CALLOUT_FRAME = {} as Record<CalloutKey, CalloutFrame>;
for (const k of CALLOUT_KEYS) {
  const L = CALLOUT_LAYOUT[k];
  const near = L.side === "right" ? L.x - 6 : L.x + CALLOUT_WIDTH;
  const far = L.side === "right" ? L.x + CALLOUT_WIDTH : L.x;
  CALLOUT_FRAME[k] = { pin: round1(calloutPins(k)[k]), elbow: [near, L.ruleY], far: Math.round(far) };
}

export interface CalloutLines {
  /** `M pin L elbow`, with the pin where it sits in the callout's own pose. */
  leader: string;
  /** `M elbow H end`: the rule under the label. Never moves. */
  rule: string;
  /** Pin centre in the callout's own pose. */
  pin: Pt;
}

export function calloutLines(k: CalloutKey): CalloutLines {
  const { pin, elbow, far } = CALLOUT_FRAME[k];
  return { leader: `M${f(pin)}L${f(elbow)}`, rule: `M${f(elbow)}H${far}`, pin };
}

export interface CalloutTransforms {
  /** `transform` for the leader path; undefined when the pin is where the leader was drawn. */
  leader?: string;
  /** `transform` for the pin group; undefined likewise. */
  pin?: string;
}

const m4 = (v: number): string => {
  const r = Math.round(v * 10000) / 10000;
  return Object.is(r, -0) ? "0" : String(r);
};

/**
 * Transforms that move callout k's pin to `pin` (SVG units) and stretch its leader to follow.
 * The leader matrix fixes the elbow, maps the drawn pin onto `pin` and keeps the line's
 * perpendicular at unit length, so the stroke weight never changes.
 */
export function calloutTransforms(k: CalloutKey, pin: Pt): CalloutTransforms {
  const ref = CALLOUT_FRAME[k];
  const dx = pin[0] - ref.pin[0];
  const dy = pin[1] - ref.pin[1];
  if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) return {};
  const [ex, ey] = ref.elbow;
  const v0x = ref.pin[0] - ex;
  const v0y = ref.pin[1] - ey;
  const l0 = Math.hypot(v0x, v0y);
  const vx = pin[0] - ex;
  const vy = pin[1] - ey;
  const l = Math.hypot(vx, vy) || 1;
  const ux = v0x / l0;
  const uy = v0y / l0;
  const nx = -vy / l;
  const ny = vx / l;
  // A = v·u0ᵀ/|v0| + n·n0ᵀ, with n0 = (-uy, ux): A·v0 = v and A·n0 = n.
  const a = (vx * ux) / l0 - nx * uy;
  const c = (vx * uy) / l0 + nx * ux;
  const b = (vy * ux) / l0 - ny * uy;
  const d = (vy * uy) / l0 + ny * ux;
  const e = ex - (a * ex + c * ey);
  const g = ey - (b * ex + d * ey);
  return {
    leader: `matrix(${m4(a)} ${m4(b)} ${m4(c)} ${m4(d)} ${m4(e)} ${m4(g)})`,
    pin: `translate(${m4(dx)} ${m4(dy)})`,
  };
}

/*
 * The centre axis and the guides don't morph either: each is drawn once per pose and the stage
 * crossfades neighbours. A pose maps to the variant it shows; poses with the same lines share one.
 * Guides are hidden (group opacity 0) in assembled and running, which keep a neighbour's lines so
 * only the fade is seen.
 */
export const AXIS_VARIANT: Readonly<Record<Pose, Pose>> = {
  assembled: "assembled",
  role: "role",
  tools: "tools",
  memory: "memory",
  model: "model",
  schedule: "schedule",
  running: "assembled",
};

export const GUIDE_VARIANT: Readonly<Record<Pose, Pose>> = {
  assembled: "role",
  role: "role",
  tools: "tools",
  memory: "memory",
  model: "model",
  schedule: "schedule",
  running: "schedule",
};

export const AXIS_VARIANTS: readonly Pose[] = POSE_ORDER.filter((p) => AXIS_VARIANT[p] === p);
export const GUIDE_VARIANTS: readonly Pose[] = POSE_ORDER.filter((p) => GUIDE_VARIANT[p] === p);

/** Dash-dot centre axis: `M bottom L top`. */
export function axisPath(pose: Pose): string {
  const gearTop = GEAR.z0 + GEAR.h + POSES[pose].parts.schedule.lift;
  return seg(P(0, 0, -36), P(0, 0, gearTop + 70));
}

/** Dashed alignment lines: three stack corners plus three nameplate slide lines. */
export function guidesPath(pose: Pose): string {
  const p = POSES[pose].parts;
  const stackTop = cartBase("web") + CART.h + p.tools.lift + p["tool:web"].lift;

  // Corner guides run from the housing top to the top of the cartridge stack. The front corner
  // (x+, y+) is left out: it would pass in front of the drum and model.
  const corners: readonly (readonly [number, number])[] = [
    [-CART.x, CART.y],
    [CART.x, -CART.y],
    [-CART.x, -CART.y],
  ];
  let guides = corners.map(([x, y]) => seg(P(x, y, HOUSING.h), P(x, y, stackTop))).join("");

  // Nameplate slide lines: from the housing face to the plate's back edge.
  const slide = along.x(p.role.slide);
  const plateCorners: readonly (readonly [number, number])[] = [
    [PLATE.y1, PLATE.z1],
    [PLATE.y0, PLATE.z1],
    [PLATE.y1, PLATE.z0],
  ];
  guides += plateCorners
    .map(([y, z]) => {
      const a = P(PLATE.x0, y, z);
      return seg(a, add(a, slide));
    })
    .join("");
  return guides;
}

/** Plain-words description of each pose, for the drawing's <desc>. */
export const POSE_DESCRIPTION: Readonly<Record<Pose, string>> = {
  assembled:
    "An AI agent drawn as one machine, fully assembled: a housing with a 24-hour dial on its front, a nameplate on its side, a model core, a memory drum, four tool cartridges and a schedule wheel stacked on top, with an input chute and an output tray.",
  role:
    "The machine lifts apart along its centre axis and the nameplate slides out. The role is the agent's job, written in plain words.",
  tools:
    "The four tool cartridges slide out one above the other: web, python, sql and files. Tools let the agent read web pages, run code and open your files.",
  memory:
    "The memory drum lifts clear and turns a quarter turn. Memory lets the agent remember what it learned last time.",
  model:
    "The model core lifts clear and lights up. The model runs on your own computer by default.",
  schedule:
    "The schedule wheel at the top turns until its 07:00 tappet meets the index. The agent wakes up at 07:00 and gets on with the job.",
  running:
    "The machine snaps back together and runs: the hand on the 24-hour dial has passed 07:00 and the run is live.",
};

/** Scale of world units to SVG units, re-exported for consumers sizing things against the drawing. */
export const WORLD_SCALE = S;
