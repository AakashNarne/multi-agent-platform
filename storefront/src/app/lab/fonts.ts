/**
 * Typefaces under evaluation. Throwaway — this file goes with the /lab route
 * once a direction is picked, and only the winning pair moves into
 * app/layout.tsx.
 *
 * Loaded through next/font so each face is self-hosted, preloaded, and
 * metric-matched to its fallback (no CLS). Geist comes from the `geist`
 * package rather than Google, because Next 14's bundled font catalogue does
 * not carry it.
 */

import {
  Inter,
  Inter_Tight,
  Instrument_Serif,
  JetBrains_Mono,
} from "next/font/google";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-inter-tight",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-instrument-serif",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

/** Every face at once, so the lab can switch between them without a reload. */
export const labFontVariables = [
  inter.variable,
  interTight.variable,
  instrumentSerif.variable,
  jetbrainsMono.variable,
  GeistSans.variable,
  GeistMono.variable,
].join(" ");
