import * as React from "react";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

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
  className?: string;
}

export function Field({
  id,
  label,
  hint,
  error,
  children,
  className,
}: FieldProps): React.ReactElement {
  const messageId = error || hint ? `${id}-message` : undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        "aria-describedby": messageId,
        "aria-invalid": error ? true : undefined,
      })}
      {error ? (
        <p id={messageId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
