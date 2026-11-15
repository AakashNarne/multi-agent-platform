import * as React from "react";

import { cx } from "@/lib/css";
import styles from "./card.module.css";

/** A ruled section: a hairline above, no box. Boxes-in-boxes are avoided on purpose. */
function make(base: string | undefined, name: string) {
  const C = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    ({ className, ...props }, ref) => <div ref={ref} className={cx(base, className)} {...props} />,
  );
  C.displayName = name;
  return C;
}

const Card = make(styles.card, "Card");
const CardHeader = make(styles.header, "CardHeader");
const CardTitle = make(styles.title, "CardTitle");
const CardContent = make(styles.content, "CardContent");
const CardFooter = make(styles.footer, "CardFooter");

export { Card, CardHeader, CardTitle, CardContent, CardFooter };
