"use client";

/**
 * The one sanctioned way to run anime.js from a React component.
 *
 *   const { ref } = useAnimeScope((self) => {
 *     animate(self.root!.querySelectorAll("[data-reveal]"), {
 *       opacity: [0, 1],
 *       y: [10, 0],
 *       delay: stagger(60),
 *       ...tier("morph"),
 *     });
 *   });
 *   return <section ref={ref}>…</section>;
 *
 * WHY A SCOPE AND NOT A BARE animate().
 *
 * A Scope owns everything constructed inside its .add() callback and reverts
 * all of it on cleanup — inline styles are restored, observers disconnected,
 * split text un-split. React StrictMode is on in this app, so every effect
 * runs mount → cleanup → mount in development; without that revert, anything
 * that MUTATES THE DOM would be applied twice.
 *
 * Which leads to the rule that matters:
 *
 *   Construct text.split(), svg.createDrawable(), onScroll() and
 *   createDraggable() INSIDE the setup callback. Never outside it.
 *
 * Created outside, they are not owned by the scope, are never reverted, and
 * StrictMode double-wraps your text in nested per-character spans on the
 * second mount. That failure is silent in production and confusing in
 * development, which is exactly the kind of bug worth designing out.
 *
 * `root` is handed the ref OBJECT, not ref.current — the scope resolves the
 * element lazily, so a null first render is fine.
 */

import { useEffect, useRef, type DependencyList, type RefObject } from "react";
import { createScope, type Scope } from "animejs";

import { readMotionTokens } from "@/lib/motion/tokens";

/**
 * Return a cleanup function from `setup` for anything the scope cannot revert
 * on its own — a bare addEventListener, a timeout. Animations, observers and
 * splitters need no manual teardown.
 */
export type ScopeSetup = (self: Scope) => void | (() => void);

export interface AnimeScope<T extends HTMLElement> {
  /** Attach to the element that bounds this scope's selectors. */
  ref: RefObject<T>;
  /** The live scope, for imperative control after setup. Null before mount. */
  scope: RefObject<Scope | null>;
}

export function useAnimeScope<T extends HTMLElement = HTMLDivElement>(
  setup: ScopeSetup,
  deps: DependencyList = [],
): AnimeScope<T> {
  const ref = useRef<T>(null);
  const scope = useRef<Scope | null>(null);

  // The setup callback is almost always an inline arrow, so depending on its
  // identity would re-run the scope every render. `deps` is the contract
  // instead, exactly as useEffect's is.
  const setupRef = useRef(setup);
  setupRef.current = setup;

  useEffect(() => {
    if (ref.current === null) return;

    const tokens = readMotionTokens();

    scope.current = createScope({
      root: ref as RefObject<HTMLElement>,
      defaults: { duration: tokens.standard, ease: tokens.easeMorph },
      // Lets a setup branch on self.matches.reduce to skip work that is
      // pointless at zero duration, rather than to pick a duration — the
      // durations already collapse via the tokens.
      mediaQueries: { reduce: "(prefers-reduced-motion: reduce)" },
    }).add((self) =>
      // anime types the scope argument as optional; it is always passed.
      setupRef.current(self as Scope),
    );

    return () => {
      scope.current?.revert();
      scope.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { ref, scope };
}
