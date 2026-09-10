/**
 * The product's three typefaces, loaded once for the whole storefront.
 *
 * Inter Tight for display, Inter for text, JetBrains Mono for data. The
 * storefront previously shipped no next/font at all and let `ui-sans-serif`
 * resolve per platform, which is why it rendered differently on every OS — and
 * why `ui-monospace` (SF Mono / Consolas / DejaVu Sans Mono, three different
 * widths) visibly broke mono micro-label alignment.
 *
 * Inter Tight is a real tight display cut rather than Inter squeezed with
 * negative tracking, which is what the old `tracking-tightest: -0.04em` was
 * approximating. Weights are limited to what the site actually sets.
 *
 * next/font self-hosts and preloads each face and, with adjustFontFallback left
 * on by default, emits a metric-matched local fallback so swapping in the real
 * face causes no layout shift.
 */

import { Inter, Inter_Tight, JetBrains_Mono } from "next/font/google";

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

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

/** Applied to <html> so every face is available to the whole tree. */
export const fontVariables = [
  inter.variable,
  interTight.variable,
  jetbrainsMono.variable,
].join(" ");
