import type { ReactNode } from "react";

/** The micro-label above a heading. */
export function Eyebrow({
  children,
}: {
  children: ReactNode;
}): React.ReactElement {
  return <span>{children}</span>;
}

interface SectionHeaderProps {
  eyebrow?: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  as?: "h1" | "h2" | "h3";
}

/** A section's eyebrow, heading and lede. Structure only since the reset. */
export function SectionHeader({
  eyebrow,
  title,
  lede,
  as: Tag = "h2",
}: SectionHeaderProps): React.ReactElement {
  return (
    <header>
      {eyebrow === undefined ? null : <Eyebrow>{eyebrow}</Eyebrow>}
      <Tag>{title}</Tag>
      {lede === undefined ? null : <p>{lede}</p>}
    </header>
  );
}
