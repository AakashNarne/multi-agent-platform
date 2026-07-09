import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter } from "next/font/google";

import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { QueryProvider } from "@/components/query-provider";
import { AccentProvider } from "@/components/preferences/accent-provider";
import { StartupOverlay } from "@/components/lifecycle/startup-overlay";
import { Sidebar } from "@/components/sidebar";
import { Header } from "@/components/header";
import { Backdrop } from "@/components/backdrop";
import { PageTransition } from "@/components/motion/page-transition";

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
const ACCENT_INIT_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem("map:accent-scale"));if(!s||!s.light||!s.dark)return;var r=document.documentElement.style;var k=Object.keys(s.light);for(var i=0;i<k.length;i++){r.setProperty("--accent-light-"+k[i],String(s.light[k[i]]));if(s.dark[k[i]])r.setProperty("--accent-dark-"+k[i],String(s.dark[k[i]]))}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}): React.ReactElement {
  return (
    <html lang="en" suppressHydrationWarning className={inter.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ACCENT_INIT_SCRIPT }} />
      </head>
      <body className="font-sans">
        {/*
          Dark-first identity (THEME.md): the synthesized theme leads with the
          usejarvis-adjacent dark canvas, matching the developer/operator
          convention in color_defaults_research.md §3/§5. `enableSystem` stays
          on, so a fresh install with no stored preference lands on dark, but
          users can still choose Light or System in Preferences and that choice
          persists (storageKey "map:theme"). To revert to OS-following defaults,
          change defaultTheme back to "system".
        */}
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          storageKey="map:theme"
          disableTransitionOnChange
        >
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
