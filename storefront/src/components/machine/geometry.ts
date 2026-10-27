// Isometric projection and drawing primitives for the agent machine.
// Port of the sketch generator (.impeccable/mocks/storefront/exploded.html):
// world units are millimetre-ish model units, z is up, the explode axis is z.

export const S = 0.9;
const C = Math.cos(Math.PI / 6);
const KA = Math.sqrt(1.5);
const KB = Math.SQRT1_2;

/** Fixed viewBox; the machine origin (0,0,0) sits at (OX, OY). */
export const VIEW = { w: 1220, h: 820, ox: 600, oy: 680 } as const;

export interface ViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const FULL_VIEW: ViewBox = { x: 0, y: 0, w: VIEW.w, h: VIEW.h };

/**
 * Crop for the landing's pinned stage: every pose, its callouts at 13px and the axis fit,
 * with the empty side margins of the full view cut away so the drawing can be drawn larger.
 */
export const STAGE_VIEW: ViewBox = { x: 160, y: 44, w: 940, h: 772 };

export type Pt = readonly [number, number];

export function P(x: number, y: number, z: number): Pt {
  return [VIEW.ox + (x - y) * C * S, VIEW.oy + ((x + y) * 0.5 - z) * S];
}

/** Screen-space offsets for a move along one world axis. */
export const along = {
  x: (d: number): Pt => [d * C * S, d * 0.5 * S],
  y: (d: number): Pt => [-d * C * S, d * 0.5 * S],
  z: (d: number): Pt => [0, -d * S],
};

export function n(v: number): string {
  const r = Math.round(v * 10) / 10;
  return Object.is(r, -0) ? "0" : String(r);
}

export const f = (p: Pt): string => `${n(p[0])},${n(p[1])}`;

export function poly(pts: readonly Pt[], close = true): string {
  return `M${pts.map(f).join("L")}${close ? "Z" : ""}`;
}

export const seg = (a: Pt, b: Pt): string => `M${f(a)}L${f(b)}`;

export const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];

export interface BoxFaces {
  top: string;
  front: string;
  right: string;
}

/** The three visible faces of an axis-aligned box: top (z1), front (y1), right (x1). */
export function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): BoxFaces {
  return {
    top: poly([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)]),
    front: poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)]),
    right: poly([P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)]),
  };
}

export interface Ellipse {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/** A circle of radius r lying in the plane z, centred on (cx, cy). */
export function ell(r: number, z: number, cx = 0, cy = 0): Ellipse {
  const c = P(cx, cy, z);
  return { cx: c[0], cy: c[1], rx: KA * S * r, ry: KB * S * r };
}

/** Visible silhouette of a vertical cylinder between z0 and z1 (top cap drawn separately). */
export function cylSide(r: number, z0: number, z1: number): string {
  const c0 = P(0, 0, z0);
  const c1 = P(0, 0, z1);
  const a = KA * S * r;
  const b = KB * S * r;
  return (
    `M${n(c0[0] - a)},${n(c0[1])}A${n(a)} ${n(b)} 0 0 0 ${n(c0[0] + a)},${n(c0[1])}` +
    `L${n(c1[0] + a)},${n(c1[1])}A${n(a)} ${n(b)} 0 0 1 ${n(c1[0] - a)},${n(c1[1])}Z`
  );
}

/** Vertical ribs on the visible half of a cylinder, plus front grooves at the given heights. */
export function cylDetail(r: number, z0: number, z1: number, ribs: number, grooves: readonly number[]): string {
  const c0 = P(0, 0, z0);
  const c1 = P(0, 0, z1);
  const a = KA * S * r;
  const b = KB * S * r;
  let d = "";
  for (let i = 1; i < ribs; i++) {
    const u = (Math.PI * i) / ribs;
    const x = c0[0] + a * Math.cos(u);
    const yy = b * Math.sin(u);
    d += `M${n(x)},${n(c0[1] + yy - 1)}V${n(c1[1] + yy + 1)}`;
  }
  for (const z of grooves) {
    const cy = P(0, 0, z)[1];
    d += `M${n(c0[0] - a)},${n(cy)}A${n(a)} ${n(b)} 0 0 0 ${n(c0[0] + a)},${n(cy)}`;
  }
  return d;
}

export type Plane = "top" | "front" | "right";

/**
 * Matrix mapping flat plane coordinates (u right, v down) onto a box face.
 * top: u = +x, v = +y. front (a y = const face): u = +x, v = -z. right (x = const): u = -y, v = -z.
 * k = S for geometry drawn in world units, k = 1 for text sized in screen units.
 */
export function planeMatrix(plane: Plane, at: Pt, k: number = S): string {
  const m: Record<Plane, readonly [number, number, number, number]> = {
    top: [C * k, 0.5 * k, -C * k, 0.5 * k],
    front: [C * k, 0.5 * k, 0, k],
    right: [C * k, -0.5 * k, 0, k],
  };
  const [a, b, c, d] = m[plane];
  return `matrix(${a.toFixed(4)} ${b.toFixed(4)} ${c.toFixed(4)} ${d.toFixed(4)} ${n(at[0])} ${n(at[1])})`;
}

/** Point at angle deg (0 = +u, clockwise on screen) and radius r in flat plane coordinates. */
export function polar(deg: number, r: number): Pt {
  const t = (deg * Math.PI) / 180;
  return [r * Math.cos(t), r * Math.sin(t)];
}

/** Circles as one path (flat plane or screen coordinates). */
export function circles(list: readonly (readonly [number, number, number])[]): string {
  return list
    .map(([cx, cy, r]) => `M${n(cx - r)},${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0`)
    .join("");
}

/** Screen-space ellipses as one path. */
export function ellipses(list: readonly Ellipse[]): string {
  return list
    .map(
      ({ cx, cy, rx, ry }) =>
        `M${n(cx - rx)},${n(cy)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0`,
    )
    .join("");
}

/** Arc in flat plane coordinates, angles in degrees (clockwise on screen). */
export function arc(r: number, fromDeg: number, toDeg: number): string {
  const a = polar(fromDeg, r);
  const b = polar(toDeg, r);
  const large = Math.abs(toDeg - fromDeg) > 180 ? 1 : 0;
  return `M${f(a)}A${n(r)} ${n(r)} 0 ${large} 1 ${f(b)}`;
}

/** Spur gear outline in flat plane coordinates. */
export function gearOutline(teeth: number, rRoot: number, rTip: number): string {
  const pts: Pt[] = [];
  for (let i = 0; i < teeth * 4; i++) {
    const u = (2 * Math.PI * i) / (teeth * 4);
    const r = i % 4 === 1 || i % 4 === 2 ? rTip : rRoot;
    pts.push([r * Math.cos(u), r * Math.sin(u)]);
  }
  return `M${pts.map(f).join("L")}Z`;
}

/** 24-hour clock angle in flat plane degrees: 00 at the top, clockwise. */
export const hourDeg = (h: number): number => -90 + h * 15;
