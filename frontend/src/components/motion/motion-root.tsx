"use client";

/**
 * Installs the anime.js engine defaults once for the document, and keeps them
 * in step with the OS reduced-motion preference.
 *
 * Renders nothing. Mounted high in the root layout so every animation that
 * omits duration/ease inherits the motion tokens rather than anime's own
 * 1000ms/outQuad defaults.
 */

import { useEffect } from "react";

import {
  installMotionDefaults,
  refreshMotionDefaults,
} from "@/lib/motion/engine";

export function MotionRoot(): null {
  useEffect(() => {
    installMotionDefaults();

    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    query.addEventListener("change", refreshMotionDefaults);
    return () => query.removeEventListener("change", refreshMotionDefaults);
  }, []);

  return null;
}
