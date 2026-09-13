"use client";

import * as React from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";

/**
 * Radix's checkbox, unstyled. The tick used to be a lucide icon; it is a
 * character now, because with no stylesheet an empty indicator gives a sighted
 * operator no way to tell a checked box from an unchecked one. Radix's
 * `role="checkbox"` / `aria-checked` already covered assistive tech.
 */
const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>((props, ref) => (
  <CheckboxPrimitive.Root ref={ref} {...props}>
    <CheckboxPrimitive.Indicator>✓</CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = CheckboxPrimitive.Root.displayName;

export { Checkbox };
