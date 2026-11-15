// The storefront's signature drawing: one agent as an isometric line-art machine.
// Server-safe (no client hooks). Every part is drawn assembled; the pose only
// translates/rotates part groups, so anime.js can drive the same groups later.

import { useId, type ReactElement } from "react";
import {
  arc,
  box,
  circles,
  cylDetail,
  cylSide,
  FULL_VIEW,
  gearOutline,
  hourDeg,
  n,
  P,
  planeMatrix,
  polar,
  poly,
  seg,
  type ViewBox,
} from "./geometry";
import {
  AXIS_VARIANT,
  AXIS_VARIANTS,
  CALLOUT_COPY,
  CALLOUT_KEYS,
  CALLOUT_LAYOUT,
  CALLOUT_OPACITY,
  CALLOUT_WIDTH,
  CART,
  DIAL,
  DRUM,
  GEAR,
  GUIDE_VARIANT,
  GUIDE_VARIANTS,
  HOUSING,
  INDEX_DEG,
  MODEL,
  PLATE,
  POSE_DESCRIPTION,
  POSES,
  TAPPET_HOUR,
  TOOL_ORDER,
  axisPath,
  calloutLines,
  calloutPins,
  calloutTransforms,
  guidesPath,
  offsetOf,
  type PartState,
  type Pose,
  type ToolId,
} from "./poses";
import styles from "./machine.module.css";

export interface MachineProps {
  pose: Pose;
  ground?: "stone" | "charcoal";
  className?: string;
  /** Accessible name; the <desc> always describes the current pose. */
  title?: string;
  /** Part of the drawing to show (registration marks follow it). Defaults to the full view. */
  view?: ViewBox;
}

const DEFAULT_TITLE = "An AI agent, drawn as a machine";

const TOOL_LABEL: Readonly<Record<ToolId, string>> = {
  web: "T01  web",
  python: "T02  python",
  sql: "T03  sql",
  files: "T04  files",
};

function translate(s: PartState): string | undefined {
  const [x, y] = offsetOf(s);
  return x === 0 && y === 0 ? undefined : `translate(${n(x)} ${n(y)})`;
}

const rotate = (deg: number): string | undefined => (deg === 0 ? undefined : `rotate(${n(deg)})`);

/** Axis-aligned rectangle in flat plane coordinates. */
const rect = (u0: number, v0: number, u1: number, v1: number): string =>
  poly([
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ]);

/** Radial segments in flat plane coordinates. */
function radials(list: readonly (readonly [number, number, number])[]): string {
  return list.map(([deg, r0, r1]) => seg(polar(deg, r0), polar(deg, r1))).join("");
}

/** A radial bar from r0 to r1 at angle deg, half-width w, in flat plane coordinates. */
function radialBar(deg: number, r0: number, r1: number, w: number): string {
  const [ux, uy] = polar(deg, 1);
  const px = -uy * w;
  const py = ux * w;
  const a = polar(deg, r0);
  const b = polar(deg, r1);
  return poly([
    [a[0] + px, a[1] + py],
    [b[0] + px, b[1] + py],
    [b[0] - px, b[1] - py],
    [a[0] - px, a[1] - py],
  ]);
}

function Faces({ b }: { b: ReturnType<typeof box> }): ReactElement {
  return (
    <>
      <path className={styles.face} d={b.front} />
      <path className={styles.face} d={b.right} />
      <path className={styles.face} d={b.top} />
    </>
  );
}

// ---- Parts

function Housing({ hand }: { hand: number }): ReactElement {
  const { x, y, h } = HOUSING;
  const dialTicks =
    radials(Array.from({ length: 24 }, (_, i) => [hourDeg(i), i % 6 === 0 ? 41 : 45, 49] as const)) +
    radials(
      Array.from({ length: 96 }, (_, i) => i)
        .filter((i) => i % 4 !== 0)
        .map((i) => [hourDeg(i / 4), 47, 49] as const),
    );
  const vents = Array.from({ length: 15 }, (_, i) => seg([40, -(40 + i * 6)], [122, -(40 + i * 6)])).join("");
  const sideVents = Array.from({ length: 21 }, (_, i) => -90 + i * 9)
    .map((yy) => seg([-yy, -12], [-yy, -58]))
    .join("");
  return (
    <g data-part="housing">
      <Faces b={box(-x, x, -y, y, 0, h)} />
      <g transform={planeMatrix("top", P(0, 0, h))}>
        <path className={styles.hair} d={rect(-x + 12, -y + 12, x - 12, y - 12)} />
        <path className={styles.hair} d={circles([[0, 0, 52], [0, 0, 44]])} />
        <path className={styles.edge} d={circles([[-118, -83, 4], [118, -83, 4], [118, 83, 4], [-118, 83, 4]])} />
      </g>
      <g transform={planeMatrix("front", P(0, y, 0))}>
        <path className={styles.face} d={circles([[DIAL.cx, -DIAL.cz, DIAL.r]])} />
        <path className={styles.edge} d={circles([[DIAL.cx, -DIAL.cz, 51]])} />
        <g transform={`translate(${DIAL.cx} ${-DIAL.cz})`}>
          <path className={styles.hair} d={dialTicks} />
          <path className={styles.schedDash} d={arc(54, hourDeg(6.5), hourDeg(7.5))} />
          {(["00", "06", "12", "18"] as const).map((lab, i) => {
            const [u, v] = polar(hourDeg(i * 6), 33);
            return (
              <text key={lab} className={styles.dialLabel} x={n(u)} y={n(v)} textAnchor="middle" dominantBaseline="central">
                {lab}
              </text>
            );
          })}
          <g data-part="hand" transform={rotate(hand)}>
            <path className={styles.hand} d="M0,9L0,-40" />
            <path className={styles.face} d={circles([[0, 0, 3]])} />
          </g>
        </g>
        <path className={styles.hair} d={vents} />
        <path className={styles.face} d={rect(-112, -10, 112, -24)} />
        <path className={styles.led} d={circles([[128, -138, 2.8]])} />
      </g>
      <g transform={planeMatrix("right", P(x, 0, 0))}>
        <path className={styles.hair} d={sideVents} />
      </g>
    </g>
  );
}

function Io(): ReactElement {
  const sheetLines = Array.from({ length: 4 }, (_, k) => seg([156, -(166 - k * 7)], [182 - (k % 2) * 10, -(166 - k * 7)])).join("");
  const paperLines = Array.from({ length: 6 }, (_, k) => 124 + k * 8)
    .map((yy, k) => seg([-50, yy], [30 - (k % 3) * 12, yy]))
    .join("");
  return (
    <g data-part="io">
      <Faces b={box(HOUSING.x, 198, -90, -20, 96, 138)} />
      <g transform={planeMatrix("top", P(0, 0, 138))}>
        <path className={styles.edge} d={rect(146, -84, 192, -26)} />
      </g>
      <g transform={planeMatrix("front", P(0, -55, 0))}>
        <path className={styles.face} d={rect(150, -138, 188, -176)} />
        <path className={styles.hair} d={sheetLines} />
      </g>
      <Faces b={box(-100, 100, HOUSING.y, 180, 12, 20)} />
      <g transform={planeMatrix("top", P(0, 0, 20))}>
        <path className={styles.face} d={rect(-64, 112, 58, 170)} />
        <path className={styles.hair} d={paperLines} />
      </g>
    </g>
  );
}

function Role({ state }: { state: PartState }): ReactElement {
  return (
    <g data-part="role" transform={translate(state)}>
      <Faces b={box(PLATE.x0, PLATE.x1, PLATE.y0, PLATE.y1, PLATE.z0, PLATE.z1)} />
      <g transform={planeMatrix("right", P(PLATE.x1, PLATE.y1, PLATE.z1))}>
        <text className={styles.plateLabel} x="6" y="11">
          role
        </text>
        <text className={styles.plateName} x="6" y="25">
          research
        </text>
      </g>
    </g>
  );
}

function Model({ state, light }: { state: PartState; light: number }): ReactElement {
  const { half, z0, h } = MODEL;
  const z1 = z0 + h;
  let fins = "";
  for (let v = -50; v <= 50; v += 7) {
    fins += seg(P(v, half, z0 + 6), P(v, half, z1 - 6)) + seg(P(half, v, z0 + 6), P(half, v, z1 - 6));
  }
  const top = Array.from({ length: 7 }, (_, i) => -24 + i * 8)
    .map((v) => seg([v, -30], [v, -44]) + seg([30, v], [44, v]) + seg([v, 30], [v, 44]) + seg([-30, v], [-44, v]))
    .join("");
  return (
    <g data-part="model" transform={translate(state)}>
      <Faces b={box(-half, half, -half, half, z0, z1)} />
      <path className={styles.hair} d={fins} />
      <g transform={planeMatrix("top", P(0, 0, z1))}>
        <path className={styles.edge} d={top} />
        <path className={styles.face} d={rect(-30, -30, 30, 30)} />
        <path className={styles.hair} d={rect(-22, -22, 22, 22)} />
        <path data-part="core-light" className={styles.light} d={rect(-30, -30, 30, 30)} opacity={light} />
        <text className={styles.plateValue} x="0" y="0" textAnchor="middle" dominantBaseline="central">
          local
        </text>
      </g>
    </g>
  );
}

function Memory({ state, drum }: { state: PartState; drum: number }): ReactElement {
  const { r, z0, h } = DRUM;
  const z1 = z0 + h;
  return (
    <g data-part="memory" transform={translate(state)}>
      <path className={styles.face} d={cylSide(r, z0, z1)} />
      <path className={styles.hair} d={cylDetail(r, z0, z1, 34, [z0 + 10, z1 - 10])} />
      <g transform={planeMatrix("top", P(0, 0, z1))}>
        <path className={styles.face} d={circles([[0, 0, r]])} />
        <path className={styles.hair} d={circles([[0, 0, 58], [0, 0, 42], [0, 0, 26]])} />
        <g data-part="drum" transform={rotate(drum)}>
          <path className={styles.edge} d={`${seg(polar(0, 26), polar(0, 58))}${poly([polar(-5, 62), polar(0, 70), polar(5, 62)])}`} />
        </g>
        <path className={styles.face} d={circles([[0, 0, 10]])} />
      </g>
    </g>
  );
}

function Cartridge({ tool, state }: { tool: ToolId; state: PartState }): ReactElement {
  const z0 = CART.z0 + CART.h * TOOL_ORDER.indexOf(tool);
  const grip = Array.from({ length: 8 }, (_, i) => 60 + i * 6)
    .map((u) => seg([u, -4], [u, -14]))
    .join("");
  return (
    <g data-part="tool" data-tool={tool} transform={translate(state)}>
      <Faces b={box(-CART.x, CART.x, -CART.y, CART.y, z0, z0 + CART.h)} />
      <g transform={planeMatrix("front", P(0, CART.y, z0))}>
        <text className={styles.cartLabel} x="-98" y="-5.5">
          {TOOL_LABEL[tool]}
        </text>
        <path className={styles.hair} d={grip} />
      </g>
      <g transform={planeMatrix("right", P(CART.x, 0, z0))}>
        <path className={styles.edge} d={rect(-20, -5, 20, -13)} />
      </g>
    </g>
  );
}

function Schedule({ state, gear }: { state: PartState; gear: number }): ReactElement {
  const z1 = GEAR.z0 + GEAR.h;
  const ticks = radials(Array.from({ length: 24 }, (_, i) => [hourDeg(i), i % 6 === 0 ? 68 : 75, 84] as const));
  const holes = circles(
    Array.from({ length: 6 }, (_, i) => {
      const [u, v] = polar(i * 60 + 30, 52);
      return [u, v, 8] as const;
    }),
  );
  const t = hourDeg(TAPPET_HOUR);
  return (
    <g data-part="schedule" transform={translate(state)}>
      <path className={styles.face} d={cylSide(GEAR.rTip, GEAR.z0, z1)} />
      <g transform={planeMatrix("top", P(0, 0, z1))}>
        <g data-part="gear" transform={rotate(gear)}>
          <path className={styles.face} d={gearOutline(60, GEAR.rRoot, GEAR.rTip)} />
          <path className={styles.hair} d={circles([[0, 0, 86]])} />
          <path className={styles.hair} d={ticks} />
          <path className={styles.edge} d={holes} />
          <path className={styles.tappet} d={radialBar(t, 74, 93, 5)} />
        </g>
        <path className={styles.face} d={poly([polar(INDEX_DEG - 4, 100), polar(INDEX_DEG, 116), polar(INDEX_DEG + 4, 100)])} />
        <path className={styles.face} d={circles([[0, 0, 34]])} />
        <path className={styles.edge} d={circles([[0, 0, 6]])} />
        <text className={styles.schedLabel} x="0" y="18" textAnchor="middle" dominantBaseline="central">
          07:00
        </text>
      </g>
    </g>
  );
}

// ---- Construction marks

const REG = 22;
function regMarks({ x, y, w, h }: ViewBox): string {
  return (
    [
      [x + REG, y + REG],
      [x + w - REG, y + REG],
      [x + REG, y + h - REG],
      [x + w - REG, y + h - REG],
    ] as const
  )
    .map(([u, v]) => `M${u - 7},${v}H${u + 7}M${u},${v - 7}V${v + 7}`)
    .join("");
}

/** Callout line height and the gap from the last baseline to the rule, in em of the callout size. */
const CO_LINE = 1.25;
const CO_RULE_GAP = 0.55;

// ---- Component

export function Machine({ pose, ground = "stone", className, title, view = FULL_VIEW }: MachineProps): ReactElement {
  const uid = useId();
  const titleId = `${uid}-title`;
  const descId = `${uid}-desc`;
  const def = POSES[pose];
  const p = def.parts;
  const pins = calloutPins(pose);

  return (
    <svg
      viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
      role="img"
      aria-labelledby={titleId}
      aria-describedby={descId}
      className={className ? `${styles.root} ${className}` : styles.root}
      data-ground={ground}
      data-pose={pose}
      data-live={pose === "running" ? "" : undefined}
    >
      <title id={titleId}>{title ?? DEFAULT_TITLE}</title>
      <desc id={descId}>{POSE_DESCRIPTION[pose]}</desc>

      <path className={styles.reg} d={regMarks(view)} />
      <g data-axis>
        {AXIS_VARIANTS.map((v) => (
          <path key={v} data-variant={v} className={styles.axis} d={axisPath(v)} opacity={v === AXIS_VARIANT[pose] ? undefined : 0} />
        ))}
      </g>

      <Housing hand={p.hand.rotate} />
      <Io />
      <g data-part="guides" opacity={p.guides.opacity}>
        {GUIDE_VARIANTS.map((v) => (
          <path key={v} data-variant={v} className={styles.guide} d={guidesPath(v)} opacity={v === GUIDE_VARIANT[pose] ? undefined : 0} />
        ))}
      </g>
      <Role state={p.role} />
      <Model state={p.model} light={p["core-light"].opacity} />
      <Memory state={p.memory} drum={p.drum.rotate} />
      <g data-part="tools" transform={translate(p.tools)}>
        {TOOL_ORDER.map((tool) => (
          <Cartridge key={tool} tool={tool} state={p[`tool:${tool}`]} />
        ))}
      </g>
      <Schedule state={p.schedule} gear={p.gear.rotate} />

      {CALLOUT_KEYS.map((k) => {
        const L = CALLOUT_LAYOUT[k];
        const copy = CALLOUT_COPY[k];
        const lines = calloutLines(k);
        const moved = calloutTransforms(k, pins[k]);
        const opacity = CALLOUT_OPACITY[def.callouts[k]];
        const left = L.side === "left";
        const tx = left ? L.x + CALLOUT_WIDTH : L.x;
        // Stacked up from the rule in em, so the block holds together at any callout size.
        const top = CO_RULE_GAP + copy.benefit.length * CO_LINE;
        return (
          <g key={k} data-callout={k} data-state={def.callouts[k]} opacity={opacity}>
            <path data-leader className={styles.leader} d={lines.leader} transform={moved.leader} />
            <path data-rule className={styles.leader} d={lines.rule} />
            <g data-pin transform={moved.pin}>
              <path className={styles.pin} d={circles([[lines.pin[0], lines.pin[1], 4.5]])} />
              <path className={styles.pinDot} d={circles([[lines.pin[0], lines.pin[1], 1.6]])} />
            </g>
            <text className={styles.coText} x={tx} y={L.ruleY} textAnchor={left ? "end" : "start"}>
              <tspan className={styles.coTitle} x={tx} dy={`${-top}em`}>
                <tspan className={styles.coIndex}>{copy.index}</tspan>
                <tspan dx="0.9em">{copy.title}</tspan>
              </tspan>
              {copy.benefit.map((line) => (
                <tspan key={line} className={styles.coBody} x={tx} dy={`${CO_LINE}em`}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
