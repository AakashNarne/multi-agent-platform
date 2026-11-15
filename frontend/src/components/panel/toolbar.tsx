"use client";

import * as React from "react";
import styles from "@/components/panel/panel.module.css";

/** The controls that live in a pane's header. */

export const ToolButton = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement>
>(({ type = "button", ...props }, ref) => (
  <button ref={ref} type={type} className={styles.toolButton} {...props} />
));
ToolButton.displayName = "ToolButton";

/**
 * A filter as a row of buttons rather than a select, so every option is
 * visible. The pressed state is carried by `aria-pressed` alone now.
 */
export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{ label: string; value: T }>;
  value: T;
  onChange: (v: T) => void;
}): React.ReactElement {
  return (
    <div className={styles.segmented}>
      <span className={styles.segmentedLabel}>{label}</span>
      <div role="group" aria-label={label} className={styles.segmentedGroup}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
