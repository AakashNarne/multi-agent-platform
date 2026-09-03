"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { Button } from "@/components/ui/button";
import { DEFAULT_THEME, THEME_LABELS } from "@/lib/theme/themes";

export function ThemeToggle(): React.ReactElement {
  // `theme`, not `resolvedTheme`: with enableSystem off the two are equivalent,
  // and the preferences drawer reads `theme`, so both controls stay in sync off
  // one value.
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const reduce = useReducedMotion();

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && theme === "dark";
  const next = isDark ? DEFAULT_THEME : "dark";

  return (
    <Button
      variant="outline"
      size="icon"
      aria-label={`Switch to ${THEME_LABELS[next]} theme`}
      className="size-9 overflow-hidden"
      onClick={() => setTheme(next)}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={isDark ? "sun" : "moon"}
          initial={reduce ? false : { y: 12, opacity: 0, rotate: -30 }}
          animate={{ y: 0, opacity: 1, rotate: 0 }}
          exit={reduce ? undefined : { y: -12, opacity: 0, rotate: 30 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="grid place-items-center"
        >
          {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </motion.span>
      </AnimatePresence>
    </Button>
  );
}
