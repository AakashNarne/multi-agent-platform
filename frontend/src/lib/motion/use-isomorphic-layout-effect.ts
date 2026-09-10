"use client";

/**
 * useLayoutEffect on the client, useEffect on the server.
 *
 * Both apps' client components are still server-rendered for the initial HTML,
 * and React warns that useLayoutEffect does nothing during SSR. The warning is
 * correct and the aliasing is the standard answer: the effects that need it
 * here (measuring a nav item, zeroing an element before it paints) have
 * nothing to do on the server anyway, and useEffect is a no-op there too.
 */

import { useEffect, useLayoutEffect } from "react";

export const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;
