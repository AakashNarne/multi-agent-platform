/**
 * Tool glyphs: one small mechanical part per tool, drawn as line-art in a
 * 24 x 24 box with a constant 1.25px stroke (non-scaling, so a 16px glyph and
 * a 48px glyph carry the same weight of line).
 *
 *   web_search  -> lens / aperture
 *   http_fetch  -> connector plug
 *   file_read   -> plate with ruled lines
 *   file_write  -> plate with a scribing nib
 *   python_exec -> gear
 *   sql_query   -> cylinder / drum
 *   mcp_call    -> linkage between two pivots
 *
 * `ToolAssembly` mounts a template's parts on one shaft, so a catalogue row
 * reads as the small machine that agent is built from.
 */

import * as React from "react";

import styles from "./tool-glyph.module.css";

export const GLYPH_STROKE = 1.25;

const KNOWN = [
  "web_search",
  "http_fetch",
  "file_read",
  "file_write",
  "python_exec",
  "sql_query",
  "mcp_call",
] as const;

type KnownTool = (typeof KNOWN)[number];

function isKnown(tool: string): tool is KnownTool {
  return (KNOWN as readonly string[]).includes(tool);
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Eight-tooth gear outline, computed once. */
const GEAR_PATH = ((): string => {
  const teeth = 8;
  const outer = 9.6;
  const inner = 7.4;
  const pts: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    const corners: Array<[number, number]> = [
      [inner, a0],
      [outer, a0 + step * 0.12],
      [outer, a0 + step * 0.42],
      [inner, a0 + step * 0.54],
    ];
    for (const [r, a] of corners) {
      pts.push(`${round(12 + r * Math.cos(a))} ${round(12 + r * Math.sin(a))}`);
    }
  }
  return `M${pts.join(" L")} Z`;
})();

/** Six aperture blades: lines from an inner hexagon's corners, tangent-wise. */
const APERTURE_PATH = ((): string => {
  const segs: string[] = [];
  const hex: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const x = 12 + 3.2 * Math.cos(a);
    const y = 12 + 3.2 * Math.sin(a);
    hex.push(`${round(x)} ${round(y)}`);
    const b = a + Math.PI / 2.4;
    segs.push(`M${round(x)} ${round(y)} L${round(12 + 8.2 * Math.cos(b))} ${round(12 + 8.2 * Math.sin(b))}`);
  }
  return `M${hex.join(" L")} Z ${segs.join(" ")}`;
})();

function Parts({ tool }: { tool: string }): React.ReactElement {
  const k = isKnown(tool) ? tool : null;
  switch (k) {
    case "web_search":
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d={APERTURE_PATH} />
        </>
      );
    case "http_fetch":
      return (
        <>
          <path d="M7 8.5h10v5.5a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3z" />
          <path d="M9.5 8.5V3.5M14.5 8.5V3.5" />
          <path d="M12 17v4.5" />
          <path d="M9.5 12h5" />
        </>
      );
    case "file_read":
      return (
        <>
          <path d="M5.5 3h9l4 4v14h-13z" />
          <path d="M14.5 3v4h4" />
          <path d="M8.5 11h7M8.5 14h7M8.5 17h4.5" />
        </>
      );
    case "file_write":
      return (
        <>
          <path d="M5.5 3h9l4 4v6M18.5 18.5V21h-13V3" />
          <path d="M14.5 3v4h4" />
          <path d="M10 18.5l1-3.5 7.5-7.5 2.5 2.5-7.5 7.5z" />
          <path d="M8.5 11h3" />
        </>
      );
    case "python_exec":
      return (
        <>
          <path d={GEAR_PATH} />
          <circle cx="12" cy="12" r="3" />
        </>
      );
    case "sql_query":
      return (
        <>
          <ellipse cx="12" cy="5.5" rx="7" ry="2.5" />
          <path d="M5 5.5v13c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-13" />
          <path d="M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" />
        </>
      );
    case "mcp_call":
      return (
        <>
          <circle cx="6" cy="17" r="2.75" />
          <circle cx="18" cy="7" r="2.75" />
          <path d="M8.1 15.25 15.9 8.75" />
          <path d="M3 21h6M15 3h6" />
        </>
      );
    default:
      // A tool the backend added later: a plain bracket with a pin.
      return (
        <>
          <rect x="5" y="5" width="14" height="14" rx="1.5" />
          <circle cx="12" cy="12" r="2" />
        </>
      );
  }
}

/** One tool's part. Decorative by default; pass `title` to make it an image. */
export function ToolGlyph({
  tool,
  size = 24,
  title,
  className,
}: {
  tool: string;
  size?: number;
  title?: string;
  className?: string;
}): React.ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={GLYPH_STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className === undefined ? styles.glyph : `${styles.glyph} ${className}`}
      role={title === undefined ? undefined : "img"}
      aria-hidden={title === undefined ? true : undefined}
      aria-label={title}
      data-glyph={tool}
    >
      <Parts tool={tool} />
    </svg>
  );
}

const PITCH = 30; // horizontal distance between mounted parts, in glyph units

/**
 * A template's tools mounted on one shaft. With no tools it draws the bare
 * shaft and a single plate: the agent only thinks and writes.
 */
export function ToolAssembly({
  tools,
  size = 20,
  className,
}: {
  tools: readonly string[];
  size?: number;
  className?: string;
}): React.ReactElement {
  const parts = tools.length === 0 ? [] : [...tools];
  const count = Math.max(parts.length, 1);
  const width = count * PITCH + 6;
  const scale = size / 24;
  const last = (count - 1) * PITCH + 29;
  const shaft = [
    "M1 9v6M1 12h2.5",
    ...parts.slice(1).map((_, i) => `M${i * PITCH + 29} 12h4`),
    `M${last} 12H${width - 1}M${width - 1} 9v6`,
  ].join(" ");
  return (
    <svg
      width={round(width * scale)}
      height={size}
      viewBox={`0 0 ${width} 24`}
      fill="none"
      stroke="currentColor"
      strokeWidth={GLYPH_STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className === undefined ? styles.glyph : `${styles.glyph} ${className}`}
      aria-hidden="true"
    >
      {/* The shaft: segments between parts plus a mount at each end. */}
      <path d={shaft} stroke="var(--line-strong)" data-shaft />
      {parts.length === 0 ? (
        <g transform="translate(4 0)" data-part>
          <path d="M1 6h22v9H12l-4 3.5V15H1z" />
        </g>
      ) : (
        parts.map((tool, i) => (
          <g key={`${tool}-${i}`} transform={`translate(${i * PITCH + 4} 0)`} data-part>
            <Parts tool={tool} />
          </g>
        ))
      )}
    </svg>
  );
}
