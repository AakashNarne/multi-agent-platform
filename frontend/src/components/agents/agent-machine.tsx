"use client";

/**
 * An agent drawn as a machine, in exploded view along one axis: the
 * instructions plate, the memory disc stack, the model core and one gear per
 * tool it may call. Every part comes from the agent's real config, and every
 * part carries a leader-line callout naming what it is. The drawing is a
 * reading aid; the same facts are printed as text beside it.
 */

import * as React from "react";
import { animate, stagger, svg } from "animejs";

import { EASE, useAnimeScope } from "@/lib/motion";
import type { AgentRead } from "@/lib/api/types";

import styles from "./agent-machine.module.css";

const H = 440;
const CY = 214;
const GAP = 64;
const LABEL_W = 132;
const LABEL_STEP = 150;
const TOP_Y = 58; // underline of the top callout row
const BOTTOM_Y = 384; // underline of the bottom callout row

type Side = "top" | "bottom";

interface Callout {
  key: string;
  side: Side;
  anchor: readonly [number, number];
  title: string;
  value: string;
  tone?: "live" | "muted";
}

interface Part {
  key: string;
  /** Centre of the part's front face. */
  cx: number;
  /** Where the part flies in from, relative to its resting place. */
  from: number;
  node: React.ReactNode;
}

function clip(s: string, n = 24): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

/** Right half of an ellipse: the visible back edge of a disc seen from the left. */
function backArc(cx: number, rx: number, ry: number): string {
  return `M${cx} ${CY - ry}A${rx} ${ry} 0 0 1 ${cx} ${CY + ry}`;
}

/** Side walls joining a front face to its back edge. */
function walls(cx0: number, cx1: number, ry: number): string {
  return `M${cx0} ${CY - ry}H${cx1}M${cx0} ${CY + ry}H${cx1}`;
}

function Plate({
  cx,
  lines,
}: {
  cx: number;
  lines: number;
}): React.ReactElement {
  const rx = 28;
  const ry = 108;
  const rows = Array.from({ length: lines }, (_, i) => i);
  return (
    <>
      <path className={styles.art} d={backArc(cx + 7, rx, ry)} />
      <path className={styles.art} d={walls(cx, cx + 7, ry)} />
      <ellipse className={styles.face} cx={cx} cy={CY} rx={rx} ry={ry} />
      <ellipse
        className={styles.faint}
        cx={cx}
        cy={CY}
        rx={rx - 5}
        ry={ry - 10}
      />
      {rows.map((i) => {
        const y = CY - 66 + i * (132 / Math.max(lines - 1, 1));
        const half =
          rx * Math.sqrt(Math.max(0, 1 - ((y - CY) / (ry - 14)) ** 2));
        const len = half * (i % 3 === 2 ? 0.9 : 1.4);
        return (
          <line
            key={i}
            className={styles.art}
            x1={cx - half * 0.7}
            y1={y + 2}
            x2={cx - half * 0.7 + len}
            y2={y - 1}
          />
        );
      })}
      <ellipse
        className={styles.art}
        cx={cx - 4}
        cy={CY - 84}
        rx={1.6}
        ry={3.2}
      />
      <ellipse
        className={styles.art}
        cx={cx - 4}
        cy={CY + 84}
        rx={1.6}
        ry={3.2}
      />
    </>
  );
}

function MemoryStack({
  cx,
  on,
}: {
  cx: number;
  on: boolean;
}): React.ReactElement {
  const rx = 22;
  const ry = 74;
  if (!on) {
    return <ellipse className={styles.ghost} cx={cx} cy={CY} rx={rx} ry={ry} />;
  }
  const discs = [4, 3, 2, 1, 0];
  return (
    <>
      {discs.map((d) => (
        <React.Fragment key={d}>
          <path className={styles.art} d={backArc(cx + d * 9 + 5, rx, ry)} />
          <path
            className={styles.art}
            d={walls(cx + d * 9, cx + d * 9 + 5, ry)}
          />
          <ellipse
            className={styles.face}
            cx={cx + d * 9}
            cy={CY}
            rx={rx}
            ry={ry}
          />
        </React.Fragment>
      ))}
      <ellipse
        className={styles.faint}
        cx={cx}
        cy={CY}
        rx={rx * 0.7}
        ry={ry * 0.72}
      />
      <ellipse
        className={styles.art}
        cx={cx}
        cy={CY}
        rx={rx * 0.32}
        ry={ry * 0.3}
      />
      <ellipse
        className={styles.ticks}
        cx={cx}
        cy={CY}
        rx={rx * 0.86}
        ry={ry * 0.88}
      />
    </>
  );
}

const CORE_DEPTH = 104;

function Core({ cx, live }: { cx: number; live: boolean }): React.ReactElement {
  const rx = 40;
  const ry = 134;
  const fins = Array.from(
    { length: Math.floor(CORE_DEPTH / 8) },
    (_, i) => (i + 1) * 8,
  );
  return (
    <>
      <path className={styles.art} d={walls(cx, cx + CORE_DEPTH, ry)} />
      <path className={styles.art} d={backArc(cx + CORE_DEPTH, rx, ry)} />
      {fins.map((d) => (
        <path key={d} className={styles.faint} d={backArc(cx + d, rx, ry)} />
      ))}
      <ellipse className={styles.face} cx={cx} cy={CY} rx={rx} ry={ry} />
      <ellipse
        className={styles.ticks}
        cx={cx}
        cy={CY}
        rx={rx * 0.9}
        ry={ry * 0.92}
      />
      <ellipse
        className={styles.art}
        cx={cx}
        cy={CY}
        rx={rx * 0.74}
        ry={ry * 0.76}
      />
      <ellipse
        className={styles.faint}
        cx={cx}
        cy={CY}
        rx={rx * 0.5}
        ry={ry * 0.5}
      />
      <ellipse
        className={styles.art}
        cx={cx}
        cy={CY}
        rx={rx * 0.2}
        ry={ry * 0.18}
      />
      <ellipse
        className={styles.art}
        cx={cx}
        cy={CY}
        rx={rx * 0.08}
        ry={ry * 0.07}
      />
      {live ? (
        <path
          className={styles.liveArc}
          d={`M${cx - rx * 0.62} ${CY + ry * 0.66}A${rx * 0.9} ${ry * 0.92} 0 0 0 ${cx + rx * 0.2} ${CY + ry * 0.9}`}
        />
      ) : null}
    </>
  );
}

function Gear({ cx }: { cx: number }): React.ReactElement {
  const rx = 26;
  const ry = 90;
  const bolts = [0.25, 0.75, 1.25, 1.75].map((t) => t * Math.PI);
  return (
    <>
      <path className={styles.art} d={walls(cx, cx + 10, ry)} />
      <path className={styles.art} d={backArc(cx + 10, rx, ry)} />
      <ellipse
        className={styles.teeth}
        cx={cx + 2}
        cy={CY}
        rx={rx + 2}
        ry={ry + 4}
      />
      <ellipse className={styles.face} cx={cx} cy={CY} rx={rx} ry={ry} />
      <ellipse
        className={styles.art}
        cx={cx}
        cy={CY}
        rx={rx * 0.66}
        ry={ry * 0.66}
      />
      <ellipse
        className={styles.art}
        cx={cx}
        cy={CY}
        rx={rx * 0.22}
        ry={ry * 0.2}
      />
      {bolts.map((a) => (
        <ellipse
          key={a}
          className={styles.art}
          cx={cx + Math.cos(a) * rx * 0.44}
          cy={CY + Math.sin(a) * ry * 0.44}
          rx={2}
          ry={5.5}
        />
      ))}
    </>
  );
}

function GhostGear({ cx }: { cx: number }): React.ReactElement {
  return <ellipse className={styles.ghost} cx={cx} cy={CY} rx={26} ry={90} />;
}

function Shaft({ cx }: { cx: number }): React.ReactElement {
  return (
    <>
      <path className={styles.art} d={walls(cx, cx + 40, 16)} />
      <path className={styles.art} d={backArc(cx + 40, 6, 16)} />
      <ellipse className={styles.face} cx={cx} cy={CY} rx={6} ry={16} />
      <ellipse className={styles.art} cx={cx} cy={CY} rx={2.4} ry={6} />
    </>
  );
}

function llmString(agent: AgentRead, key: string): string | null {
  const v = agent.llm_config[key];
  return typeof v === "string" && v.trim() !== "" ? v : null;
}

/** Push callout x positions apart so labels on one row never collide. */
function spread(callouts: Callout[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const side of ["top", "bottom"] as const) {
    let last = -Infinity;
    for (const c of callouts
      .filter((k) => k.side === side)
      .sort((a, b) => a.anchor[0] - b.anchor[0])) {
      const want = Math.max(c.anchor[0] - 24, 16);
      const x = Math.max(want, last + LABEL_STEP);
      out.set(c.key, x);
      last = x;
    }
  }
  return out;
}

export function AgentMachine({
  agent,
  live = false,
}: {
  agent: AgentRead;
  /** Draws the rust live arc on the core while a run is in flight. */
  live?: boolean;
}): React.ReactElement {
  const frame = React.useRef<HTMLDivElement>(null);
  const [frameW, setFrameW] = React.useState(0);
  React.useEffect(() => {
    const el = frame.current;
    if (el === null) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry !== undefined) setFrameW(Math.round(entry.contentRect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const memoryOn = agent.memory_config["enabled"] === true;
  const model = llmString(agent, "model");
  const provider = llmString(agent, "provider");
  const temperature = agent.llm_config["temperature"];
  const words =
    agent.instructions.trim() === ""
      ? 0
      : agent.instructions.trim().split(/\s+/).length;
  const plateLines =
    words === 0 ? 2 : Math.min(9, Math.max(3, Math.ceil(words / 12)));

  // Lay the parts out left to right along the axis.
  const parts: Part[] = [];
  const callouts: Callout[] = [];
  let x = 64;

  const plateX = x;
  parts.push({
    key: "plate",
    cx: plateX,
    from: -90,
    node: <Plate cx={plateX} lines={plateLines} />,
  });
  callouts.push({
    key: "plate",
    side: "bottom",
    anchor: [plateX - 6, CY + 106],
    title: "instructions",
    value: words === 0 ? "none written" : `${words} words`,
    tone: words === 0 ? "muted" : undefined,
  });
  x += 7 + GAP + 22;

  const memX = x;
  parts.push({
    key: "memory",
    cx: memX,
    from: -60,
    node: <MemoryStack cx={memX} on={memoryOn} />,
  });
  callouts.push({
    key: "memory",
    side: "top",
    anchor: [memX + 4, CY - 74],
    title: "memory",
    value: memoryOn ? "on, recalls past runs" : "off",
    tone: memoryOn ? undefined : "muted",
  });
  x += (memoryOn ? 36 + 22 : 22) + GAP + 40;

  const coreX = x;
  parts.push({
    key: "core",
    cx: coreX,
    from: 0,
    node: <Core cx={coreX} live={live} />,
  });
  callouts.push({
    key: "core",
    side: "top",
    anchor: [coreX + 12, CY - 133],
    title: "model core",
    value: clip(
      model ?? (provider !== null ? `${provider} default` : "platform default"),
    ),
  });
  callouts.push({
    key: "core-settings",
    side: "bottom",
    anchor: [coreX + 30, CY + 128],
    title: live ? "running now" : "provider",
    value: live
      ? "a run is in progress"
      : `${clip(provider ?? "platform default", 16)}${typeof temperature === "number" ? ` · ${temperature.toFixed(2)}` : ""}`,
    tone: live ? "live" : undefined,
  });
  x += CORE_DEPTH + 40 + GAP;

  if (agent.tools.length === 0) {
    const gx = x;
    parts.push({
      key: "tool-none",
      cx: gx,
      from: 60,
      node: <GhostGear cx={gx} />,
    });
    callouts.push({
      key: "tool-none",
      side: "top",
      anchor: [gx, CY - 90],
      title: "tools",
      value: "none granted",
      tone: "muted",
    });
    x += 26 + GAP;
  } else {
    agent.tools.forEach((tool, i) => {
      const gx = x;
      parts.push({
        key: `tool-${tool}`,
        cx: gx,
        from: 60 + i * 30,
        node: <Gear cx={gx} />,
      });
      callouts.push({
        key: `tool-${tool}`,
        side: i % 2 === 0 ? "top" : "bottom",
        anchor: [gx + 2, i % 2 === 0 ? CY - 92 : CY + 92],
        title: `tool ${i + 1}`,
        value: clip(tool),
      });
      x += 10 + 26 + 46;
    });
    x += GAP - 46;
  }

  const shaftX = x;
  parts.push({
    key: "shaft",
    cx: shaftX,
    from: 120,
    node: <Shaft cx={shaftX} />,
  });
  x += 40 + 40;

  const labelX = spread(callouts);
  const maxLabel = Math.max(
    ...[...labelX.values()].map((v) => v + LABEL_W + 16),
  );
  const drawn = Math.max(x, maxLabel);
  // Widen the sheet to the frame's aspect so the drawing sits centred at a
  // steady height on wide screens; on narrow ones it keeps its own width and
  // scrolls sideways rather than shrinking the callouts to nothing.
  const width = Math.max(drawn, Math.round((frameW * H) / 500));
  const offset = Math.round((width - drawn) / 2);

  const key = `${agent.id}|${agent.tools.join(",")}|${memoryOn ? 1 : 0}`;
  const root = useAnimeScope<SVGSVGElement>(
    ({ reduced }) => {
      if (reduced) return;
      animate("[data-part]", {
        x: {
          from: (t: unknown) =>
            Number((t as Element).getAttribute("data-from") ?? 0),
          to: 0,
        },
        opacity: { from: 0, to: 1 },
        duration: 1100,
        delay: stagger(80),
        ease: EASE.out,
      });
      animate(svg.createDrawable("[data-leader]"), {
        draw: ["0 0", "0 1"],
        duration: 600,
        delay: stagger(60, { start: 650 }),
        ease: EASE.out,
      });
      animate("[data-callout]", {
        opacity: { from: 0, to: 1 },
        duration: 400,
        delay: stagger(60, { start: 900 }),
        ease: EASE.out,
      });
    },
    [key],
  );

  const summary = [
    `${agent.name}, drawn as a machine.`,
    `Model: ${model ?? provider ?? "platform default"}.`,
    `${agent.tools.length} ${agent.tools.length === 1 ? "tool" : "tools"}${agent.tools.length ? `: ${agent.tools.join(", ")}` : ""}.`,
    `Memory ${memoryOn ? "on" : "off"}.`,
    words === 0 ? "No instructions." : `Instructions: ${words} words.`,
  ].join(" ");

  return (
    <div ref={frame} className={styles.frame}>
      <svg
        ref={root}
        className={styles.machine}
        viewBox={`0 0 ${width} ${H}`}
        style={{ minWidth: Math.min(drawn, 760) }}
        role="img"
        aria-label={summary}
      >
        {[
          [14, 14],
          [width - 14, 14],
          [14, H - 14],
          [width - 14, H - 14],
        ].map(([cx = 0, cy = 0]) => (
          <path
            key={`${cx}-${cy}`}
            className={styles.cross}
            d={`M${cx - 5} ${cy}H${cx + 5}M${cx} ${cy - 5}V${cy + 5}`}
          />
        ))}
        <line className={styles.axis} x1={28} y1={CY} x2={width - 28} y2={CY} />
        <g transform={`translate(${offset} 0)`}>
          {[...parts].reverse().map((p) => (
            <g key={p.key} data-part data-from={p.from}>
              {p.node}
            </g>
          ))}
          {callouts.map((c) => {
            const lx = labelX.get(c.key) ?? c.anchor[0];
            const ly = c.side === "top" ? TOP_Y : BOTTOM_Y;
            const [ax, ay] = c.anchor;
            return (
              <g
                key={c.key}
                className={
                  c.tone === "live"
                    ? styles.liveCallout
                    : c.tone === "muted"
                      ? styles.mutedCallout
                      : undefined
                }
              >
                <path
                  data-leader
                  className={styles.leader}
                  d={`M${ax} ${ay}L${lx} ${ly}H${lx + LABEL_W}`}
                />
                <circle className={styles.dot} cx={ax} cy={ay} r={2.2} />
                <g data-callout>
                  {c.side === "top" ? (
                    <>
                      <text className={styles.calloutTitle} x={lx} y={ly - 22}>
                        {c.title}
                      </text>
                      <text className={styles.calloutValue} x={lx} y={ly - 7}>
                        {c.value}
                      </text>
                    </>
                  ) : (
                    <>
                      <text className={styles.calloutTitle} x={lx} y={ly + 17}>
                        {c.title}
                      </text>
                      <text className={styles.calloutValue} x={lx} y={ly + 32}>
                        {c.value}
                      </text>
                    </>
                  )}
                </g>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
