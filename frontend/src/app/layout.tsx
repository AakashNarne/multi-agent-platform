import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, Inter_Tight, JetBrains_Mono } from "next/font/google";

import "./globals.css";
// KaTeX's stylesheet, for the $math$ that markdown-content.tsx renders in the
// run console. Global CSS can only be imported from here.
import "katex/dist/katex.min.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeCookieSync } from "@/components/theme-cookie-sync";
import { QueryProvider } from "@/components/query-provider";
import { AccentProvider } from "@/components/preferences/accent-provider";
import { StartupOverlay } from "@/components/lifecycle/startup-overlay";
import { StatusRail } from "@/components/chrome/status-rail";
import { Sidebar } from "@/components/chrome/sidebar";
import { CommandBar } from "@/components/chrome/command-bar";
import { CommandPalette } from "@/components/chrome/command-palette";
import { BootSequence } from "@/components/motion/boot-sequence";
import { PageTransition } from "@/components/motion/page-transition";
import { MotionRoot } from "@/components/motion/motion-root";
import { MotionProvider } from "@/components/preferences/motion-provider";
import {
  DEFAULT_THEME,
  THEME_COOKIE_KEY,
  THEME_NAMES,
} from "@/lib/theme/themes";
import { THEME_STORAGE_KEY } from "@/lib/theme/storage";
import {
  MOTION_ATTRIBUTE,
  MOTION_COOKIE_KEY,
  MOTION_LEVELS,
  MOTION_STORAGE_KEY,
} from "@/lib/motion/level";

/*
 * Three faces: Inter Tight for display, Inter for text, JetBrains Mono for
 * data. The mono face is loaded rather than left to `ui-monospace`, which
 * resolves to SF Mono / Consolas / DejaVu Sans Mono depending on the OS — three
 * different advance widths, which visibly broke the sidebar's and the header's
 * mono micro-label alignment across platforms.
 */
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

const fontVariables = [
  inter.variable,
  interTight.variable,
  jetbrainsMono.variable,
].join(" ");

export const metadata: Metadata = {
  title: "Multi-Agent Platform",
  description: "Control surface for the self-hosted multi-agent platform.",
};

/**
 * Pre-paint accent restore: applies the persisted accent scale before first
 * paint so a custom accent never flashes blue. Mirrors
 * lib/theme/accent-scale.ts#applyAccentScales; storage key from
 * lib/theme/storage.ts (inlined — this must run before any bundle loads).
 */
/**
 * Pre-paint theme reconciliation. Runs before next-themes' own inline script,
 * which is what actually stamps data-theme; this only normalises the value
 * next-themes is about to read, so there is exactly one place that decides how
 * the attribute is written.
 *
 * Two jobs:
 *   1. Migrate retired theme names. "light" and "system" no longer define any
 *      tokens (THEME.md §Themes) — an install that still has one stored would
 *      otherwise paint an unthemed document.
 *   2. Adopt the cross-app cookie when this origin has no stored choice yet, so
 *      a theme picked on the storefront carries into the app when both are
 *      served from the same host.
 *   3. Stamp data-anim="on" so globals.css can hide JS-animated elements
 *      before first paint. Without it, SSR renders a reveal at opacity 1, the
 *      effect sets it to 0, and it flashes. Stamped outside the try so a
 *      failure in the theme logic cannot leave animations without their
 *      from-state; a client with JS off never gets the attribute and sees
 *      fully-rendered content.
 */
const THEME_INIT_SCRIPT = `(function(){document.documentElement.dataset.anim="on";try{var K=${JSON.stringify(
  THEME_STORAGE_KEY,
)};var C=${JSON.stringify(THEME_COOKIE_KEY)};var D=${JSON.stringify(
  DEFAULT_THEME,
)};var V=${JSON.stringify(
  THEME_NAMES,
)};var t=localStorage.getItem(K);if(t&&V.indexOf(t)<0){localStorage.setItem(K,D);return}if(t)return;var m=document.cookie.match(new RegExp("(?:^|; )"+C+"=([^;]*)"));if(m){var c=decodeURIComponent(m[1]);if(V.indexOf(c)>=0)localStorage.setItem(K,c)}}catch(e){}})();`;

/**
 * Pre-paint motion level. Same shape as the theme script and for the same
 * reason: the attribute has to be on the element before the first frame, or
 * the first reveal of a session animates for someone who asked for no
 * animation at all. Storage wins on this origin; the cross-app cookie is only
 * consulted when this origin has no stored choice.
 *
 * "full" is the absence of the attribute (see lib/motion/level.ts), so the
 * script only ever sets it for the two quieter levels.
 */
const MOTION_INIT_SCRIPT = `(function(){try{var K=${JSON.stringify(
  MOTION_STORAGE_KEY,
)};var C=${JSON.stringify(MOTION_COOKIE_KEY)};var V=${JSON.stringify(
  MOTION_LEVELS,
)};var A=${JSON.stringify(
  MOTION_ATTRIBUTE,
)};var v=localStorage.getItem(K);if(!v||V.indexOf(v)<0){var m=document.cookie.match(new RegExp("(?:^|; )"+C+"=([^;]*)"));v=m?decodeURIComponent(m[1]):null}if(v&&V.indexOf(v)>0)document.documentElement.setAttribute(A,v)}catch(e){}})();`;

const ACCENT_INIT_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem("map:accent-scale"));if(!s||!s.light||!s.dark)return;var r=document.documentElement.style;var k=Object.keys(s.light);for(var i=0;i<k.length;i++){r.setProperty("--accent-light-"+k[i],String(s.light[k[i]]));if(s.dark[k[i]])r.setProperty("--accent-dark-"+k[i],String(s.dark[k[i]]))}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}): React.ReactElement {
  return (
    <html lang="en" suppressHydrationWarning className={fontVariables}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: MOTION_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: ACCENT_INIT_SCRIPT }} />
      </head>
      <body className="font-sans">
        {/*
          Two themes, both explicit (THEME.md §Themes): Graphite is the
          product's identity and the default a fresh install boots into; the
          dark canvas stays available as an opt-in. enableSystem is
          off deliberately — the theme is a product decision the user can
          override, not something the OS picks for them, and with only two
          named themes a "system" value would have nothing to resolve to.
        */}
        <ThemeProvider
          attribute="data-theme"
          themes={[...THEME_NAMES]}
          defaultTheme={DEFAULT_THEME}
          enableSystem={false}
          storageKey={THEME_STORAGE_KEY}
          disableTransitionOnChange
        >
          <ThemeCookieSync />
          <MotionRoot />
          <MotionProvider>
            <AccentProvider>
              <QueryProvider>
                {/* Desktop-shell splash; renders nothing in a plain browser. */}
                <StartupOverlay />
                {/*
                  Four fixed edges around one full-bleed work area. The page
                  itself never scrolls — h-[100dvh] with overflow-hidden — so
                  the rails and the command bar are always on screen and it is
                  the panes inside <main> that own their own scrolling. That is
                  the whole structural difference from the centred
                  max-w-[1400px] card dashboard this replaced.
                */}
                <BootSequence className="flex h-[100dvh] flex-col overflow-hidden bg-canvas">
                  <StatusRail />
                  <div className="flex min-h-0 flex-1">
                    <Sidebar />
                    <main className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
                      <PageTransition className="h-full overflow-y-auto">
                        {children}
                      </PageTransition>
                    </main>
                  </div>
                  <CommandBar />
                  <CommandPalette />
                </BootSequence>
              </QueryProvider>
            </AccentProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
