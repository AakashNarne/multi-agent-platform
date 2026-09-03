import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter } from "next/font/google";

import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeCookieSync } from "@/components/theme-cookie-sync";
import { QueryProvider } from "@/components/query-provider";
import { AccentProvider } from "@/components/preferences/accent-provider";
import { StartupOverlay } from "@/components/lifecycle/startup-overlay";
import { Sidebar } from "@/components/sidebar";
import { Header } from "@/components/header";
import { Backdrop } from "@/components/backdrop";
import { PageTransition } from "@/components/motion/page-transition";
import {
  DEFAULT_THEME,
  THEME_COOKIE_KEY,
  THEME_NAMES,
} from "@/lib/theme/themes";
import { THEME_STORAGE_KEY } from "@/lib/theme/storage";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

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
 */
const THEME_INIT_SCRIPT = `(function(){try{var K=${JSON.stringify(
  THEME_STORAGE_KEY,
)};var C=${JSON.stringify(THEME_COOKIE_KEY)};var D=${JSON.stringify(
  DEFAULT_THEME,
)};var V=${JSON.stringify(
  THEME_NAMES,
)};var t=localStorage.getItem(K);if(t&&V.indexOf(t)<0){localStorage.setItem(K,D);return}if(t)return;var m=document.cookie.match(new RegExp("(?:^|; )"+C+"=([^;]*)"));if(m){var c=decodeURIComponent(m[1]);if(V.indexOf(c)>=0)localStorage.setItem(K,c)}}catch(e){}})();`;

const ACCENT_INIT_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem("map:accent-scale"));if(!s||!s.light||!s.dark)return;var r=document.documentElement.style;var k=Object.keys(s.light);for(var i=0;i<k.length;i++){r.setProperty("--accent-light-"+k[i],String(s.light[k[i]]));if(s.dark[k[i]])r.setProperty("--accent-dark-"+k[i],String(s.dark[k[i]]))}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}): React.ReactElement {
  return (
    <html lang="en" suppressHydrationWarning className={inter.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: ACCENT_INIT_SCRIPT }} />
      </head>
      <body className="font-sans">
        {/*
          Two themes, both explicit (THEME.md §Themes): Phthalo Green is the
          product's identity and the default a fresh install boots into; the
          previous dark canvas stays available as an opt-in. enableSystem is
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
          <AccentProvider>
            <QueryProvider>
              {/* Desktop-shell splash; renders nothing in a plain browser. */}
              <StartupOverlay />
              <Backdrop />
              <div className="relative flex min-h-[100dvh]">
                <Sidebar />
                <div className="flex min-w-0 flex-1 flex-col">
                  <Header />
                  <main className="mx-auto w-full max-w-[1400px] flex-1 px-6 py-8">
                    <PageTransition>{children}</PageTransition>
                  </main>
                </div>
              </div>
            </QueryProvider>
          </AccentProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
