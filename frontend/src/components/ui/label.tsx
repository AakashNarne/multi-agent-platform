"use client";

import * as React from "react";
import * as LabelPrimitive from "@radix-ui/react-label";

import { cx } from "@/lib/css";
import styles from "./field.module.css";

const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root ref={ref} className={cx(styles.label, className)} {...props} />
));
Label.displayName = LabelPrimitive.Root.displayName;

export { Label };
