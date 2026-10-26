import type * as React from "react";

import s from "./run-console.module.css";

function Glyph({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function CopyGlyph(): React.ReactElement {
  return (
    <Glyph>
      <rect x="4.5" y="4.5" width="7" height="7" rx="1" />
      <path d="M9.5 4.5V3a.5.5 0 0 0-.5-.5H3a.5.5 0 0 0-.5.5v6a.5.5 0 0 0 .5.5h1.5" />
    </Glyph>
  );
}

export function CheckGlyph(): React.ReactElement {
  return (
    <Glyph>
      <path d="M2.5 7.5l3 3 6-7" />
    </Glyph>
  );
}

export function EditGlyph(): React.ReactElement {
  return (
    <Glyph>
      <path d="M9.5 2.5l2 2-6.5 6.5H3v-2z" />
      <path d="M8 4l2 2" />
    </Glyph>
  );
}

export function RegenGlyph(): React.ReactElement {
  return (
    <Glyph>
      <path d="M11.5 7a4.5 4.5 0 1 1-1.3-3.2" />
      <path d="M11 1.8v2.4H8.6" />
    </Glyph>
  );
}

export function ExportGlyph(): React.ReactElement {
  return (
    <Glyph>
      <path d="M7 2v7M4 6.5 7 9.5l3-3" />
      <path d="M2.5 10.5v1h9v-1" />
    </Glyph>
  );
}

export function SendGlyph(): React.ReactElement {
  return (
    <Glyph>
      <path d="M2.5 7h9M8 3.5 11.5 7 8 10.5" />
    </Glyph>
  );
}

export function ArrowGlyph(): React.ReactElement {
  return (
    <Glyph>
      <path d="M3 7h8M8 4l3 3-3 3" />
    </Glyph>
  );
}

export function StopGlyph(): React.ReactElement {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <rect x="1" y="1" width="8" height="8" rx="1" fill="currentColor" />
    </svg>
  );
}

export function GaugeGlyph(): React.ReactElement {
  return (
    <Glyph>
      <path d="M2 10a5 5 0 0 1 10 0" />
      <path d="M7 10l2.2-3" />
    </Glyph>
  );
}

export function Chevron(): React.ReactElement {
  return (
    <svg
      className={s.chevron}
      width="10"
      height="10"
      viewBox="0 0 10 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      aria-hidden="true"
    >
      <path d="M3.5 2 6.5 5l-3 3" />
    </svg>
  );
}
