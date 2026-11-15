"use client";

import * as React from "react";
import styles from "@/components/panel/panel.module.css";

/**
 * Route layout primitives. Structure only: the hue system, the gutter, the
 * band surfaces and the column presets were all visual and were removed in the
 * design reset.
 */

/** The scrolling page body. Bands are its children. */
export function RouteShell({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return <div className={styles.route}>{children}</div>;
}

/** A content-height section of a route, with an optional heading. */
export function Band({
  title,
  meta,
  children,
  className,
  ...props
}: {
  title?: React.ReactNode;
  meta?: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, "title">): React.ReactElement {
  return (
    <section className={className ? `${styles.band} ${className}` : styles.band} {...props}>
      {title !== undefined || meta !== undefined ? (
        <header className={styles.bandHeader}>
          {typeof title === "string" ? <h2>{title}</h2> : title}
          {meta !== undefined ? <div className={styles.bandMeta}>{meta}</div> : null}
        </header>
      ) : null}
      <div className={styles.bandBody}>{children}</div>
    </section>
  );
}

/** A group of sibling bands. Renders them in document order. */
export function BandRow({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return <div className={styles.bandRow}>{children}</div>;
}
