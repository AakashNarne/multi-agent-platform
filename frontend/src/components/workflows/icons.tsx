import * as React from "react";

/** The builder's drawn icons: one stroke weight, currentColor, no glyphs. */

type IconProps = { size?: number };

export function PlusIcon({ size = 12 }: IconProps): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

export function PlayIcon({ size = 10 }: IconProps): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden="true">
      <path d="M2.5 1.5 8.5 5l-6 3.5z" fill="currentColor" />
    </svg>
  );
}

export function TrashIcon({ size = 14 }: IconProps): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
      <path
        d="M2.5 3.5h9M5.5 3.5V2h3v1.5M3.5 3.5l.6 8.5h5.8l.6-8.5M6 6v4M8 6v4"
        stroke="currentColor"
        strokeWidth="1.1"
        fill="none"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CloseIcon({ size = 12 }: IconProps): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.3" fill="none" />
    </svg>
  );
}

export function ChevronIcon({ size = 12 }: IconProps): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <path d="M3 4.5 6 7.5 9 4.5" stroke="currentColor" strokeWidth="1.3" fill="none" />
    </svg>
  );
}

export function BackIcon({ size = 12 }: IconProps): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <path d="M7.5 2.5 4 6l3.5 3.5" stroke="currentColor" strokeWidth="1.3" fill="none" />
    </svg>
  );
}

export function CheckIcon({ size = 12 }: IconProps): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2 6.3 4.8 9 10 3.2" stroke="currentColor" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

export function CopyIcon({ size = 12 }: IconProps): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <rect x="4" y="4" width="6.5" height="6.5" rx="1" stroke="currentColor" strokeWidth="1.1" fill="none" />
      <path d="M8 2.5V2a.5.5 0 0 0-.5-.5h-5A.5.5 0 0 0 2 2v5a.5.5 0 0 0 .5.5H3" stroke="currentColor" strokeWidth="1.1" fill="none" />
    </svg>
  );
}

/** A link between two steps: dot, rule, arrowhead. */
export function ArrowIcon({ size = 16 }: IconProps): React.ReactElement {
  return (
    <svg width={size} height={size * 0.625} viewBox="0 0 16 10" aria-hidden="true">
      <path d="M1 5h12M10 2l3 3-3 3" stroke="currentColor" strokeWidth="1.2" fill="none" />
    </svg>
  );
}
