import * as React from "react";

import { identityColor } from "@/components/instrument/identity";
import type { WorkflowRead } from "@/lib/api/types";

import styles from "./schematic.module.css";

/**
 * A workflow drawn as line-art: each step a small circle filled with its
 * agent's identity colour, each link a hairline. Laid out left to right by
 * depth (longest path from a starting step), so the drawing reads in the order
 * the run walks it. Conditional links are dashed.
 */

const W = 200;
const H = 60;
const PAD_X = 10;
const PAD_Y = 9;
const R = 4.5;

interface Placed {
  id: string;
  agentId: string;
  x: number;
  y: number;
}

function layout(def: WorkflowRead["definition"]): {
  nodes: Placed[];
  edges: { key: string; d: string; conditional: boolean }[];
} {
  const ids = def.nodes.map((n) => n.id);
  const incoming = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const e of def.edges) incoming.get(e.target)?.push(e.source);

  // Depth = longest path from a root. Memoised DFS with a cycle guard, so a
  // malformed definition still draws instead of recursing forever.
  const depth = new Map<string, number>();
  const visiting = new Set<string>();
  const depthOf = (id: string): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const parents = incoming.get(id) ?? [];
    const d = parents.length === 0 ? 0 : Math.max(...parents.map(depthOf)) + 1;
    visiting.delete(id);
    depth.set(id, d);
    return d;
  };
  ids.forEach(depthOf);

  const columns = new Map<number, string[]>();
  for (const id of ids) {
    const d = depth.get(id) ?? 0;
    columns.set(d, [...(columns.get(d) ?? []), id]);
  }
  const maxDepth = Math.max(0, ...columns.keys());
  // Columns sit at most STEP apart and the drawing is centred, so a two-step
  // chain reads as a chain rather than two dots at opposite edges.
  const STEP = 56;
  const span = Math.min(W - PAD_X * 2, maxDepth * STEP);
  const left = (W - span) / 2;

  const pos = new Map<string, { x: number; y: number }>();
  for (const [d, col] of columns) {
    const x = maxDepth === 0 ? W / 2 : left + (d / maxDepth) * span;
    col.forEach((id, i) => {
      const y = col.length === 1 ? H / 2 : PAD_Y + (i / (col.length - 1)) * (H - PAD_Y * 2);
      pos.set(id, { x, y });
    });
  }

  const nodes = def.nodes.map((n) => {
    const p = pos.get(n.id) ?? { x: W / 2, y: H / 2 };
    return { id: n.id, agentId: n.agent_id, x: p.x, y: p.y };
  });

  const edges = def.edges.flatMap((e, i) => {
    const a = pos.get(e.source);
    const b = pos.get(e.target);
    if (a === undefined || b === undefined) return [];
    const mid = (a.x + b.x) / 2;
    // A gentle S between columns; a straight rule when they share a row.
    const d =
      a.y === b.y
        ? `M${a.x + R} ${a.y} L${b.x - R} ${b.y}`
        : `M${a.x + R} ${a.y} C${mid} ${a.y} ${mid} ${b.y} ${b.x - R} ${b.y}`;
    return [
      {
        key: `${e.source}-${e.target}-${i}`,
        d,
        conditional: typeof e.condition === "string" && e.condition.trim() !== "",
      },
    ];
  });

  return { nodes, edges };
}

export function WorkflowSchematic({
  definition,
}: {
  definition: WorkflowRead["definition"];
}): React.ReactElement {
  const { nodes, edges } = React.useMemo(() => layout(definition), [definition]);
  return (
    <svg
      className={styles.schematic}
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      aria-hidden="true"
      focusable="false"
    >
      <line className={styles.axis} x1="0" y1={H - 0.5} x2={W} y2={H - 0.5} />
      {edges.map((e) => (
        <path
          key={e.key}
          d={e.d}
          className={styles.edge}
          data-edge=""
          data-conditional={e.conditional ? "true" : undefined}
        />
      ))}
      {nodes.map((n) => (
        <circle
          key={n.id}
          cx={n.x}
          cy={n.y}
          r={R}
          className={styles.node}
          data-node=""
          style={{ fill: identityColor(n.agentId), transformOrigin: `${n.x}px ${n.y}px` }}
        />
      ))}
    </svg>
  );
}
