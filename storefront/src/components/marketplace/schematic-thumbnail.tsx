import type { ReactElement } from "react";
import styles from "./marketplace.module.css";

interface SchematicThumbnailProps {
  seed: string;
  className?: string;
}

interface Node {
  id: string;
  x: number;
  y: number;
  label: string;
  kind: "terminal" | "hub";
}

interface Connector {
  id: string;
  d: string;
}

function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash;
}

export function SchematicThumbnail({
  seed,
  className,
}: SchematicThumbnailProps): ReactElement {
  const hash = hashSeed(seed || "schematic");
  const nodeCount = 2 + (hash % 3); // 2, 3, or 4 nodes
  const variant = (hash >>> 4) % 3;

  let nodes: Node[] = [];
  let connectors: Connector[] = [];

  if (nodeCount === 2) {
    if (variant === 0) {
      // Direct pipeline
      nodes = [
        { id: "n1", x: 20, y: 28, label: "IN", kind: "terminal" },
        { id: "n2", x: 68, y: 28, label: "OUT", kind: "terminal" },
      ];
      connectors = [{ id: "c1", d: "M 20 28 H 68" }];
    } else if (variant === 1) {
      // Stepped up
      nodes = [
        { id: "n1", x: 18, y: 36, label: "IN", kind: "terminal" },
        { id: "n2", x: 70, y: 20, label: "OUT", kind: "terminal" },
      ];
      connectors = [{ id: "c1", d: "M 18 36 H 44 V 20 H 70" }];
    } else {
      // Stepped down
      nodes = [
        { id: "n1", x: 18, y: 20, label: "IN", kind: "terminal" },
        { id: "n2", x: 70, y: 36, label: "OUT", kind: "terminal" },
      ];
      connectors = [{ id: "c1", d: "M 18 20 H 44 V 36 H 70" }];
    }
  } else if (nodeCount === 3) {
    if (variant === 0) {
      // Linear 3-stage
      nodes = [
        { id: "n1", x: 16, y: 28, label: "IN", kind: "terminal" },
        { id: "n2", x: 44, y: 28, label: "M", kind: "hub" },
        { id: "n3", x: 72, y: 28, label: "OUT", kind: "terminal" },
      ];
      connectors = [
        { id: "c1", d: "M 16 28 H 44" },
        { id: "c2", d: "M 44 28 H 72" },
      ];
    } else if (variant === 1) {
      // Diverge into two outputs
      nodes = [
        { id: "n1", x: 16, y: 28, label: "IN", kind: "terminal" },
        { id: "n2", x: 72, y: 16, label: "O1", kind: "terminal" },
        { id: "n3", x: 72, y: 40, label: "O2", kind: "terminal" },
      ];
      connectors = [
        { id: "c1", d: "M 16 28 H 44 V 16 H 72" },
        { id: "c2", d: "M 44 28 V 40 H 72" },
      ];
    } else {
      // Converge from two inputs
      nodes = [
        { id: "n1", x: 16, y: 16, label: "I1", kind: "terminal" },
        { id: "n2", x: 16, y: 40, label: "I2", kind: "terminal" },
        { id: "n3", x: 72, y: 28, label: "OUT", kind: "terminal" },
      ];
      connectors = [
        { id: "c1", d: "M 16 16 H 44 V 28 H 72" },
        { id: "c2", d: "M 16 40 H 44 V 28" },
      ];
    }
  } else {
    // 4 nodes
    if (variant === 0) {
      // Diamond split-merge
      nodes = [
        { id: "n1", x: 14, y: 28, label: "IN", kind: "terminal" },
        { id: "n2", x: 44, y: 15, label: "T1", kind: "hub" },
        { id: "n3", x: 44, y: 41, label: "T2", kind: "hub" },
        { id: "n4", x: 74, y: 28, label: "OUT", kind: "terminal" },
      ];
      connectors = [
        { id: "c1", d: "M 14 28 H 28 V 15 H 44" },
        { id: "c2", d: "M 14 28 H 28 V 41 H 44" },
        { id: "c3", d: "M 44 15 H 60 V 28 H 74" },
        { id: "c4", d: "M 44 41 H 60 V 28" },
      ];
    } else if (variant === 1) {
      // Dual pipeline
      nodes = [
        { id: "n1", x: 16, y: 18, label: "A1", kind: "terminal" },
        { id: "n2", x: 72, y: 18, label: "A2", kind: "terminal" },
        { id: "n3", x: 16, y: 38, label: "B1", kind: "terminal" },
        { id: "n4", x: 72, y: 38, label: "B2", kind: "terminal" },
      ];
      connectors = [
        { id: "c1", d: "M 16 18 H 72" },
        { id: "c2", d: "M 16 38 H 72" },
        { id: "c3", d: "M 44 18 V 38" },
      ];
    } else {
      // Serial 4-stage pipeline
      nodes = [
        { id: "n1", x: 12, y: 28, label: "0", kind: "terminal" },
        { id: "n2", x: 33, y: 28, label: "1", kind: "hub" },
        { id: "n3", x: 55, y: 28, label: "2", kind: "hub" },
        { id: "n4", x: 76, y: 28, label: "3", kind: "terminal" },
      ];
      connectors = [
        { id: "c1", d: "M 12 28 H 33" },
        { id: "c2", d: "M 33 28 H 55" },
        { id: "c3", d: "M 55 28 H 76" },
      ];
    }
  }

  return (
    <svg
      viewBox="0 0 88 56"
      width="88"
      height="56"
      className={`${styles.schematicSvg} ${className || ""}`}
      aria-hidden="true"
      focusable="false"
    >
      {/* Hairline drafting frame */}
      <rect
        x="0.5"
        y="0.5"
        width="87"
        height="55"
        className={styles.schematicFrame}
      />

      {/* Axis datum ticks */}
      <line x1="44" y1="2" x2="44" y2="7" className={styles.schematicGrid} />
      <line x1="44" y1="49" x2="44" y2="54" className={styles.schematicGrid} />
      <line x1="2" y1="28" x2="7" y2="28" className={styles.schematicGrid} />
      <line x1="81" y1="28" x2="86" y2="28" className={styles.schematicGrid} />

      {/* Static guide lines */}
      {connectors.map((c) => (
        <path key={`guide-${c.id}`} d={c.d} className={styles.schematicGuide} />
      ))}

      {/* Animated drawing lines (stroke-dashoffset on hover) */}
      {connectors.map((c) => (
        <path
          key={`trace-${c.id}`}
          d={c.d}
          pathLength={100}
          className={styles.schematicTrace}
        />
      ))}

      {/* Nodes */}
      {nodes.map((node) => {
        const isTerminal = node.kind === "terminal";
        return (
          <g key={node.id} className={styles.schematicNodeGroup}>
            {isTerminal ? (
              <circle
                cx={node.x}
                cy={node.y}
                r="4"
                className={styles.schematicTerminal}
              />
            ) : (
              <rect
                x={node.x - 4}
                y={node.y - 4}
                width="8"
                height="8"
                className={styles.schematicHub}
              />
            )}
            <circle
              cx={node.x}
              cy={node.y}
              r="1.25"
              className={styles.schematicNodePin}
            />
          </g>
        );
      })}
    </svg>
  );
}
