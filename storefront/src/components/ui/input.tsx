import * as React from "react";

import styles from "./input.module.css";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ type, className, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={[styles.input, className].filter(Boolean).join(" ")}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export { Input };
