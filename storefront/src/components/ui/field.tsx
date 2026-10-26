import * as React from "react";

import { Label } from "@/components/ui/label";
import styles from "./field.module.css";

/**
 * Label + control + help/error, wired together.
 *
 * The point is the wiring, not the layout: `htmlFor`, `aria-describedby` and
 * `aria-invalid` are derived from one `id` here, so a form cannot ship with a
 * label pointing at nothing or an error a screen reader never announces —
 * which is what hand-rolling each field row invites.
 */
interface FieldProps {
  id: string;
  label: React.ReactNode;
  /** Rendered when there is no error. */
  hint?: React.ReactNode;
  error?: React.ReactNode;
  /** Receives the id and the aria wiring; spread them onto the control. */
  children: (props: {
    id: string;
    "aria-describedby": string | undefined;
    "aria-invalid": boolean | undefined;
  }) => React.ReactNode;
}

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: FieldProps): React.ReactElement {
  const messageId = error || hint ? `${id}-message` : undefined;

  return (
    <div className={styles.field}>
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        "aria-describedby": messageId,
        "aria-invalid": error ? true : undefined,
      })}
      {error ? (
        <p id={messageId} role="alert" className={`${styles.message} ${styles.error}`}>
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className={styles.message}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
