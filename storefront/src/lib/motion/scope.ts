"use client";

import * as React from "react";
import { createScope, type Scope } from "animejs";

import { prefersReducedMotion } from "./reduced";

/**
 * Run anime.js animations inside a scope tied to `root`. The scope is reverted
 * on unmount or when `deps` change, which keeps StrictMode double-runs and
 * route changes leak-free. Under reduced motion `setup` receives `reduced:
 * true` and should jump straight to end states.
 */
export function useAnimeScope<T extends HTMLElement | SVGElement>(
  setup: (ctx: { reduced: boolean; scope: Scope }) => void,
  deps: React.DependencyList,
): React.RefObject<T | null> {
  const root = React.useRef<T>(null);
  React.useEffect(() => {
    if (root.current === null) return;
    const reduced = prefersReducedMotion();
    const scope = createScope({ root: root as React.RefObject<HTMLElement> });
    scope.add(() => setup({ reduced, scope }));
    return () => {
      scope.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return root;
}
